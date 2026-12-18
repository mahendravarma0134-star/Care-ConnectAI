import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getEnv } from '@/lib/env';
import {
  checkRateLimit,
  getClientKey,
  handleCorsOptions,
  jsonError,
  jsonOk,
  parseJsonBody,
  sanitizeText,
} from '@/lib/http';
import {
  buildEmergencyEmailContent,
  buildIncidentKey,
  getAdminNotificationStatus,
  getVerifiedHospitalContacts,
  isEmailServiceConfigured,
  resolveEmergencyAdminEmail,
  sendEmailNotification,
  type RecipientCategoryStatus,
} from '@/lib/resendEmail';
import { createSupabaseAdminClient, getRequestAuth } from '@/lib/supabase';

const NotifySchema = z.object({
  emergencyId: z.string().trim().min(4).max(120),
  severity: z.enum(['low', 'moderate', 'urgent', 'critical']),
  warningSigns: z.array(z.string().trim().min(1).max(160)).min(1).max(15),
  reportedDuration: z.string().trim().max(120).optional().nullable(),
  severityIndicators: z.array(z.string().trim().max(120)).max(10).optional().default([]),
  contactDetails: z.string().trim().max(160).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  locationConsent: z.boolean().default(false),
  contactConsent: z.boolean().default(false),
});

// In-memory duplicate suppression & cooldown (also reinforced in Supabase emergency_notifications)
const notifiedEmergencyIds = new Map<string, number>();

export async function OPTIONS(req: NextRequest) {
  return handleCorsOptions(req);
}

export async function GET(req: NextRequest) {
  const emergencyId = req.nextUrl.searchParams.get('emergencyId')?.trim();
  if (!emergencyId) {
    return jsonError('emergencyId query parameter is required.', 400, undefined, req);
  }
  const tracked = getAdminNotificationStatus(emergencyId);
  if (!tracked) {
    return jsonOk(
      {
        success: true,
        found: false,
        emergencyId,
        status: 'not_found',
      },
      200,
      req
    );
  }
  return jsonOk({ success: true, found: true, ...tracked }, 200, req);
}

export async function POST(req: NextRequest) {
  const auth = await getRequestAuth(req);
  const clientScope = getClientKey(req, 'emergency-notify', auth.user?.id);
  const rate = checkRateLimit(clientScope, 5, 120_000);
  if (!rate.allowed) {
    return jsonError(
      'Notification rate limit reached to prevent duplicate alerts. Call 112 directly for immediate emergency assistance.',
      429,
      { errorCode: 'RATE_LIMITED', retryAfterSec: rate.retryAfterSec },
      req
    );
  }

  const parsed = await parseJsonBody(req, NotifySchema);
  if (!parsed.ok) return parsed.response;

  const {
    emergencyId,
    severity,
    warningSigns,
    reportedDuration,
    severityIndicators,
    contactDetails,
    latitude,
    longitude,
    locationConsent,
    contactConsent,
  } = parsed.data;

  if (severity !== 'critical' && severity !== 'urgent') {
    return jsonError(
      'Emergency email alerts are reserved for critical or urgent warning signs.',
      400,
      { errorCode: 'NON_EMERGENCY_SEVERITY' },
      req
    );
  }

  // Prevent duplicate sends for the exact same emergencyId or identical incident within cooldown
  const incidentKey = buildIncidentKey(clientScope, warningSigns);
  const lastSentAt =
    notifiedEmergencyIds.get(emergencyId) || notifiedEmergencyIds.get(incidentKey);
  if (lastSentAt && Date.now() - lastSentAt < 10 * 60_000) {
    return jsonError(
      'An alert has already been processed for this emergency event. Please call 112 directly.',
      409,
      { errorCode: 'DUPLICATE_NOTIFICATION' },
      req
    );
  }

  const adminDb = createSupabaseAdminClient();
  const isUuid = z.string().uuid().safeParse(emergencyId).success;

  if (adminDb && isUuid) {
    const { data: existingNotifs } = await adminDb
      .from('emergency_notifications')
      .select('id, delivery_status')
      .eq('emergency_id', emergencyId)
      .eq('delivery_status', 'sent')
      .limit(1);

    if (existingNotifs && existingNotifs.length > 0) {
      return jsonError(
        'An alert has already been sent for this emergency event. Call 112 directly.',
        409,
        { errorCode: 'DUPLICATE_NOTIFICATION' },
        req
      );
    }
  }

  const env = getEnv();
  const emailConfigured = isEmailServiceConfigured(env);

  const statuses: {
    admin: RecipientCategoryStatus;
    hospital: RecipientCategoryStatus;
    trustedContact: RecipientCategoryStatus;
  } = {
    admin: emailConfigured ? 'Not applicable' : 'Email service not configured',
    hospital: emailConfigured ? 'Not applicable' : 'Email service not configured',
    trustedContact: emailConfigured ? 'Not applicable' : 'Email service not configured',
  };

  if (!emailConfigured) {
    console.warn('[emergency/notify] email service not configured for', emergencyId);
    return jsonOk(
      {
        success: false,
        configured: false,
        emergencyId,
        message:
          'Emergency email notifications are not configured. Configure Gmail SMTP (SMTP_USER/SMTP_PASS) or Resend (RESEND_API_KEY/EMAIL_FROM) in backend/.env.local, and call 112 directly.',
        statuses,
        deliveries: [],
      },
      503,
      req
    );
  }

  // Check patient consents & trusted contacts from Supabase if authenticated
  let effectiveLocationConsent = locationConsent;
  let trustedRecipients: Array<{ name: string; email: string }> = [];

  const userDb = auth.user && auth.supabase ? auth.supabase : null;
  if (userDb && auth.user) {
    const { data: consents } = await userDb
      .from('patient_consents')
      .select('consent_type, granted')
      .eq('user_id', auth.user.id);

    const consentMap = new Map<string, boolean>(
      (consents || []).map((c) => [c.consent_type as string, Boolean(c.granted)])
    );

    if (consentMap.has('location_sharing') && consentMap.get('location_sharing') === false) {
      effectiveLocationConsent = false;
    }

    if (contactConsent && consentMap.get('trusted_contact_alerts') !== false) {
      const { data: contacts } = await userDb
        .from('emergency_contacts')
        .select('contact_name, email, notify_on_critical, notify_on_urgent, consent_granted, allow_location_sharing')
        .eq('user_id', auth.user.id)
        .eq('consent_granted', true);

      trustedRecipients = (contacts || [])
        .filter((c) =>
          severity === 'critical' ? Boolean(c.notify_on_critical) : Boolean(c.notify_on_urgent)
        )
        .map((c) => ({
          name: String(c.contact_name),
          email: String(c.email),
        }));
    }
  }

  const { subject, text, html } = buildEmergencyEmailContent({
    emergencyId,
    classification: severity,
    warningSigns: warningSigns.map((s) => sanitizeText(s, 160)),
    reportedDuration: reportedDuration ? sanitizeText(reportedDuration, 120) : null,
    severityIndicators: severityIndicators.map((s) => sanitizeText(s, 120)),
    contactDetails: contactDetails ? sanitizeText(contactDetails, 160) : null,
    latitude: effectiveLocationConsent ? latitude : null,
    longitude: effectiveLocationConsent ? longitude : null,
    locationConsent: effectiveLocationConsent,
    contactConsent,
  });

  const deliveries: Array<{
    recipientType: 'admin' | 'verified_hospital' | 'trusted_contact';
    recipient: string;
    status: 'sent' | 'failed';
    messageId?: string;
    error?: string;
  }> = [];

  if (adminDb && isUuid) {
    await adminDb.from('emergency_events').upsert(
      {
        id: emergencyId,
        user_id: auth.user?.id || null,
        severity,
        warning_signs: warningSigns,
        patient_message_summary: warningSigns.join(', ').slice(0, 300),
        latitude: effectiveLocationConsent ? latitude ?? null : null,
        longitude: effectiveLocationConsent ? longitude ?? null : null,
        location_shared: Boolean(effectiveLocationConsent && latitude != null && longitude != null),
        consent_status: contactConsent ? 'consented' : 'admin_only',
        status: 'detected',
      },
      { onConflict: 'id' }
    );
  }

  const recordAudit = async (entry: {
    recipientType: 'admin' | 'verified_hospital' | 'trusted_contact';
    recipientReference: string;
    deliveryStatus: 'sent' | 'failed';
    providerMessageId?: string;
    errorMessage?: string;
  }) => {
    if (!adminDb || !isUuid) return;
    await adminDb.from('emergency_notifications').insert({
      emergency_id: emergencyId,
      user_id: auth.user?.id || null,
      recipient_type: entry.recipientType,
      recipient_reference: entry.recipientReference,
      delivery_status: entry.deliveryStatus,
      provider_message_id: entry.providerMessageId || null,
      error_message: entry.errorMessage || null,
    });
  };

  const resolvedAdmin = await resolveEmergencyAdminEmail(adminDb || auth.supabase);
  if (resolvedAdmin.email) {
    const res = await sendEmailNotification({ to: resolvedAdmin.email, subject, text, html });
    if (res.ok) {
      statuses.admin = 'Admin notification sent';
      deliveries.push({
        recipientType: 'admin',
        recipient: resolvedAdmin.email,
        status: 'sent',
        messageId: res.messageId,
      });
      await recordAudit({
        recipientType: 'admin',
        recipientReference: resolvedAdmin.email,
        deliveryStatus: 'sent',
        providerMessageId: res.messageId,
      });
      console.info('[emergency/notify] admin sent:', emergencyId, 'provider:', res.provider, 'source:', resolvedAdmin.source, res.messageId);
    } else {
      statuses.admin = 'Notification failed';
      deliveries.push({
        recipientType: 'admin',
        recipient: resolvedAdmin.email,
        status: 'failed',
        error: res.error,
      });
      await recordAudit({
        recipientType: 'admin',
        recipientReference: resolvedAdmin.email,
        deliveryStatus: 'failed',
        errorMessage: res.error,
      });
      console.error('[emergency/notify] admin failed:', emergencyId, 'provider:', res.provider, res.error);
    }
  } else {
    statuses.admin = 'Admin email not configured';
    console.warn('[emergency/notify] admin email missing (neither database app_settings nor EMERGENCY_ADMIN_EMAIL configured) for', emergencyId);
  }

  const verifiedHospitals = getVerifiedHospitalContacts();
  if (verifiedHospitals.length > 0) {
    let anySent = false;
    let anyFailed = false;
    for (const hosp of verifiedHospitals) {
      const res = await sendEmailNotification({ to: hosp.email, subject, text, html });
      if (res.ok) {
        anySent = true;
        deliveries.push({
          recipientType: 'verified_hospital',
          recipient: hosp.name,
          status: 'sent',
          messageId: res.messageId,
        });
        await recordAudit({
          recipientType: 'verified_hospital',
          recipientReference: `${hosp.name} <${hosp.email}>`,
          deliveryStatus: 'sent',
          providerMessageId: res.messageId,
        });
      } else {
        anyFailed = true;
        deliveries.push({
          recipientType: 'verified_hospital',
          recipient: hosp.name,
          status: 'failed',
          error: res.error,
        });
        await recordAudit({
          recipientType: 'verified_hospital',
          recipientReference: `${hosp.name} <${hosp.email}>`,
          deliveryStatus: 'failed',
          errorMessage: res.error,
        });
      }
    }
    statuses.hospital = anySent
      ? 'Authorized hospital notification sent'
      : anyFailed
        ? 'Notification failed'
        : 'Not applicable';
  }

  if (contactConsent && trustedRecipients.length > 0) {
    let anySent = false;
    let anyFailed = false;
    for (const contact of trustedRecipients) {
      const res = await sendEmailNotification({ to: contact.email, subject, text, html });
      if (res.ok) {
        anySent = true;
        deliveries.push({
          recipientType: 'trusted_contact',
          recipient: contact.name,
          status: 'sent',
          messageId: res.messageId,
        });
        await recordAudit({
          recipientType: 'trusted_contact',
          recipientReference: `${contact.name} <${contact.email}>`,
          deliveryStatus: 'sent',
          providerMessageId: res.messageId,
        });
      } else {
        anyFailed = true;
        deliveries.push({
          recipientType: 'trusted_contact',
          recipient: contact.name,
          status: 'failed',
          error: res.error,
        });
        await recordAudit({
          recipientType: 'trusted_contact',
          recipientReference: `${contact.name} <${contact.email}>`,
          deliveryStatus: 'failed',
          errorMessage: res.error,
        });
      }
    }
    statuses.trustedContact = anySent
      ? 'Trusted contact notification sent'
      : anyFailed
        ? 'Notification failed'
        : 'Not applicable';
  }

  const sentCount = deliveries.filter((d) => d.status === 'sent').length;
  const firstFailureError = deliveries.find((d) => d.status === 'failed' && d.error)?.error;
  if (sentCount > 0) {
    const now = Date.now();
    notifiedEmergencyIds.set(emergencyId, now);
    notifiedEmergencyIds.set(incidentKey, now);
    if (adminDb && isUuid) {
      await adminDb
        .from('emergency_events')
        .update({ status: 'alert_sent' })
        .eq('id', emergencyId);
    }
  }

  return jsonOk(
    {
      success: sentCount > 0,
      configured: true,
      emergencyId,
      adminEmailSource: resolvedAdmin.source,
      statuses,
      deliveries,
      message:
        sentCount > 0
          ? 'Emergency notification accepted by email provider. Please still call 112 immediately.'
          : deliveries.length === 0
            ? 'No configured admin, verified hospital, or consented trusted contacts matched. Call 112 directly.'
            : firstFailureError
              ? `Notification delivery failed: ${firstFailureError} Please call 112 directly.`
              : 'Notification delivery failed. Please call 112 directly.',
    },
    sentCount > 0 ? 200 : deliveries.length === 0 ? 400 : 502,
    req
  );
}
