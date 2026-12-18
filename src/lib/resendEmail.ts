import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { z } from 'zod';
import { getEnv } from './env';

export interface VerifiedHospitalContact {
  name: string;
  email: string;
  verified: boolean;
}

export interface AdminEmailTrackingRecord {
  emergencyId: string;
  status: 'pending' | 'sent' | 'failed' | 'unconfigured' | 'duplicate_suppressed';
  message: string;
  provider?: 'gmail_smtp' | 'resend' | 'none';
  messageId?: string;
  error?: string;
  updatedAt: string;
}

export type SmtpTransporterLike = {
  verify: () => Promise<unknown>;
  sendMail: (mail: {
    from: string;
    to: string | string[];
    subject: string;
    text: string;
    html?: string;
  }) => Promise<{ messageId?: string; response?: string }>;
};

let customSmtpFactoryForTests:
  | ((env: ReturnType<typeof getEnv>) => SmtpTransporterLike)
  | null = null;

export function setSmtpTransporterFactoryForTests(
  factory: ((env: ReturnType<typeof getEnv>) => SmtpTransporterLike) | null
): void {
  customSmtpFactoryForTests = factory;
}

const VerifiedHospitalSchema = z.array(
  z.object({
    name: z.string().min(1),
    email: z.string().email(),
    verified: z.boolean(),
  })
);

const adminIncidentCooldowns = new Map<string, number>();
const adminStatusByEmergencyId = new Map<string, AdminEmailTrackingRecord>();

export function getAdminNotificationStatus(
  emergencyId: string
): AdminEmailTrackingRecord | null {
  return adminStatusByEmergencyId.get(emergencyId) || null;
}

export function isSmtpConfigured(env = getEnv()): boolean {
  return Boolean(env.smtpHost && env.smtpUser && env.smtpPass);
}

export function isResendConfigured(env = getEnv()): boolean {
  return Boolean(env.resendApiKey && env.emailFrom);
}

export function isEmailServiceConfigured(env = getEnv()): boolean {
  return isSmtpConfigured(env) || isResendConfigured(env);
}

export function getVerifiedHospitalContacts(): VerifiedHospitalContact[] {
  const env = getEnv();
  try {
    const parsed = VerifiedHospitalSchema.safeParse(
      JSON.parse(env.verifiedHospitalContactsRaw || '[]')
    );
    if (!parsed.success) return [];
    return parsed.data.filter((c) => c.verified === true);
  } catch {
    return [];
  }
}

type AppSettingsDbClient = {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        maybeSingle: () => PromiseLike<{
          data: { value?: unknown } | null;
          error: { message?: string } | null;
        }>;
      };
    };
  };
};

export async function resolveEmergencyAdminEmail(
  supabaseClient?: object | null
): Promise<{ email: string; source: 'database' | 'env' | 'none' }> {
  const env = getEnv();
  if (
    supabaseClient &&
    'from' in supabaseClient &&
    typeof (supabaseClient as { from?: unknown }).from === 'function'
  ) {
    try {
      const db = supabaseClient as AppSettingsDbClient;
      const { data, error } = await db
        .from('app_settings')
        .select('value')
        .eq('key', 'emergency_admin_email')
        .maybeSingle();

      if (!error && typeof data?.value === 'string' && z.string().email().safeParse(data.value.trim()).success) {
        return { email: data.value.trim(), source: 'database' };
      }
    } catch {
      // Optional app_settings table may not exist; fall back safely to env variable
    }
  }

  if (env.emergencyAdminEmail) {
    return { email: env.emergencyAdminEmail, source: 'env' };
  }

  return { email: '', source: 'none' };
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  const head = local.slice(0, 2);
  return `${head}***@${domain}`;
}

function createSmtpTransporter(env = getEnv()): SmtpTransporterLike {
  if (customSmtpFactoryForTests) {
    return customSmtpFactoryForTests(env);
  }
  return nodemailer.createTransport({
    host: env.smtpHost || 'smtp.gmail.com',
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: {
      user: env.smtpUser,
      pass: env.smtpPass,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 12_000,
  });
}

function formatSmtpError(err: unknown, env = getEnv()): string {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown SMTP error');
  const code = (err as { code?: string; responseCode?: number })?.code || '';
  const responseCode = (err as { responseCode?: number })?.responseCode;
  const lower = raw.toLowerCase();

  if (
    code === 'EAUTH' ||
    responseCode === 535 ||
    lower.includes('invalid login') ||
    lower.includes('username and password not accepted')
  ) {
    return `Gmail SMTP authentication failed (${code || 'EAUTH'}). Verify SMTP_USER/GMAIL_USER and ensure SMTP_PASS is a valid 16-character Google App Password (with 2-Step Verification enabled).`;
  }

  if (
    code === 'ECONNECTION' ||
    code === 'ETIMEDOUT' ||
    code === 'ENOTFOUND' ||
    code === 'ECONNREFUSED'
  ) {
    return `Unable to connect to SMTP server ${env.smtpHost || 'smtp.gmail.com'}:${env.smtpPort} (${code}). Verify SMTP_HOST, SMTP_PORT (${env.smtpSecure ? '465 SSL' : '587 STARTTLS'}), and network access.`;
  }

  return raw;
}

export async function verifySmtpConnection(): Promise<{
  provider: 'gmail_smtp' | 'resend' | 'none';
  configured: boolean;
  verified: boolean;
  host?: string;
  port?: number;
  secure?: boolean;
  userMasked?: string;
  message: string;
  error?: string;
}> {
  const env = getEnv();
  if (isSmtpConfigured(env)) {
    try {
      const transporter = createSmtpTransporter(env);
      await transporter.verify();
      return {
        provider: 'gmail_smtp',
        configured: true,
        verified: true,
        host: env.smtpHost,
        port: env.smtpPort,
        secure: env.smtpSecure,
        userMasked: maskEmail(env.smtpUser),
        message: `Connected and authenticated cleanly with ${env.smtpHost}:${env.smtpPort}.`,
      };
    } catch (err) {
      const formatted = formatSmtpError(err, env);
      return {
        provider: 'gmail_smtp',
        configured: true,
        verified: false,
        host: env.smtpHost,
        port: env.smtpPort,
        secure: env.smtpSecure,
        userMasked: maskEmail(env.smtpUser),
        message: formatted,
        error: formatted,
      };
    }
  }

  if (isResendConfigured(env)) {
    const isSandboxSender = env.emailFrom.toLowerCase().includes('onboarding@resend.dev');
    return {
      provider: 'resend',
      configured: true,
      verified: false,
      message: isSandboxSender
        ? 'Resend API key is configured using onboarding@resend.dev sandbox (Resend restricts free sandbox sends strictly to your Resend account owner email unless a custom domain or Gmail SMTP is configured).'
        : 'Resend API key and custom EMAIL_FROM domain are configured.',
    };
  }

  return {
    provider: 'none',
    configured: false,
    verified: false,
    message:
      'No email transport configured. Set Gmail SMTP (SMTP_USER, SMTP_PASS) or Resend (RESEND_API_KEY, EMAIL_FROM) in backend/.env.local.',
  };
}

export function buildEmergencyEmailContent(params: {
  emergencyId: string;
  classification?: string;
  warningSigns: string[];
  reportedDuration?: string | null;
  severityIndicators?: string[];
  detectedAt?: string;
  contactDetails?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  locationLabel?: string | null;
  locationConsent: boolean;
  contactConsent?: boolean;
}) {
  const classification = (params.classification || 'CRITICAL').toUpperCase();
  const detectedAt = params.detectedAt || new Date().toISOString();
  const durationText = params.reportedDuration || 'Not specified';
  const severityIndicators =
    params.severityIndicators && params.severityIndicators.length > 0
      ? params.severityIndicators
      : [`Severity classification: ${classification}`];

  const hasLocation =
    params.locationConsent &&
    typeof params.latitude === 'number' &&
    typeof params.longitude === 'number';

  const locationLine = hasLocation
    ? `${params.locationLabel ? `${params.locationLabel} — ` : ''}${params.latitude!.toFixed(5)}, ${params.longitude!.toFixed(5)}`
    : 'Not provided (location consent not granted)';

  const mapLinkLine = hasLocation
    ? `https://www.google.com/maps?q=${params.latitude},${params.longitude}`
    : null;

  const contactLine =
    params.contactConsent && params.contactDetails
      ? params.contactDetails
      : 'Not provided (user consent required before transmitting personal contact details)';

  const summary =
    params.warningSigns.length > 0
      ? params.warningSigns.map((s) => `- ${s}`).join('\n')
      : '- Potential critical warning signs reported';

  const subject = '🚨 CRITICAL EMERGENCY ALERT - CARE CONNECT AI';
  const text = `🚨 CRITICAL EMERGENCY ALERT - CARE CONNECT AI

Immediate human review and emergency assistance may be required.

Emergency reference: ${params.emergencyId}
Emergency classification: ${classification}
Detection timestamp: ${detectedAt}
Reported duration: ${durationText}

Detected symptoms:
${summary}

Severity indicators:
${severityIndicators.map((s) => `- ${s}`).join('\n')}

User-provided contact details:
${contactLine}

User-provided location:
${locationLine}
${mapLinkLine ? `Map link: ${mapLinkLine}\n` : ''}
IMPORTANT:
This is an automated emergency alert from Care Connect AI (SWASTHYA). It is not an official medical diagnosis or confirmation that emergency services were dispatched.`;

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#fff5f5;font-family:Arial,Helvetica,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;margin:0 auto;background:#ffffff;border:3px solid #b91c1c;border-radius:16px;overflow:hidden;">
      <tr>
        <td style="background:#dc2626;padding:22px 24px;color:#ffffff;">
          <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;">CARE CONNECT AI (SWASTHYA)</p>
          <h1 style="margin:8px 0 0;font-size:22px;line-height:1.25;">&#128680; CRITICAL EMERGENCY ALERT - CARE CONNECT AI</h1>
          <p style="margin:10px 0 0;font-size:14px;font-weight:700;background:#991b1b;display:inline-block;padding:8px 12px;border-radius:8px;">
            Immediate human review and emergency assistance may be required.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:24px;">
          <table role="presentation" width="100%" cellpadding="6" cellspacing="0" style="font-size:14px;border-collapse:collapse;">
            <tr>
              <td style="width:190px;font-weight:700;color:#7f1d1d;border-bottom:1px solid #fee2e2;">Emergency Reference</td>
              <td style="border-bottom:1px solid #fee2e2;">${escapeHtml(params.emergencyId)}</td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#7f1d1d;border-bottom:1px solid #fee2e2;">Emergency Classification</td>
              <td style="border-bottom:1px solid #fee2e2;font-weight:700;color:#dc2626;">${escapeHtml(classification)}</td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#7f1d1d;border-bottom:1px solid #fee2e2;">Detection Timestamp</td>
              <td style="border-bottom:1px solid #fee2e2;">${escapeHtml(detectedAt)}</td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#7f1d1d;border-bottom:1px solid #fee2e2;">Reported Duration</td>
              <td style="border-bottom:1px solid #fee2e2;">${escapeHtml(durationText)}</td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#7f1d1d;border-bottom:1px solid #fee2e2;vertical-align:top;">Detected Symptoms</td>
              <td style="border-bottom:1px solid #fee2e2;">
                <ul style="margin:0;padding-left:18px;">
                  ${params.warningSigns.map((s) => `<li><strong>${escapeHtml(s)}</strong></li>`).join('')}
                </ul>
              </td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#7f1d1d;border-bottom:1px solid #fee2e2;vertical-align:top;">Severity Indicators</td>
              <td style="border-bottom:1px solid #fee2e2;">
                <ul style="margin:0;padding-left:18px;">
                  ${severityIndicators.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
                </ul>
              </td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#7f1d1d;border-bottom:1px solid #fee2e2;">Contact Details</td>
              <td style="border-bottom:1px solid #fee2e2;">${escapeHtml(contactLine)}</td>
            </tr>
            <tr>
              <td style="font-weight:700;color:#7f1d1d;">Location</td>
              <td>
                ${escapeHtml(locationLine)}
                ${mapLinkLine ? `<br/><a href="${escapeHtml(mapLinkLine)}" style="color:#b91c1c;font-weight:700;">Open in Google Maps</a>` : ''}
              </td>
            </tr>
          </table>
          <p style="margin:20px 0 0;padding:12px;background:#fef2f2;border-left:4px solid #dc2626;font-size:12px;color:#4b5563;">
            Note: Automated notification from Care Connect AI (SWASTHYA). Not a confirmed diagnosis or automatic ambulance dispatch. India Emergency Helpline: <strong>112</strong>.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}

export type RecipientCategoryStatus =
  | 'Admin notification sent'
  | 'Authorized hospital notification sent'
  | 'Trusted contact notification sent'
  | 'Admin email not configured'
  | 'Notification failed'
  | 'Email service not configured'
  | 'Not applicable';

export async function sendEmailNotification(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<
  | { ok: true; messageId: string; provider: 'gmail_smtp' | 'resend' }
  | { ok: false; error: string; provider: 'gmail_smtp' | 'resend' | 'none' }
> {
  const env = getEnv();

  // Prefer real Gmail SMTP whenever configured (never Ethereal/fake transport)
  if (isSmtpConfigured(env)) {
    try {
      const transporter = createSmtpTransporter(env);
      await transporter.verify();
      const info = await transporter.sendMail({
        from: env.smtpFrom,
        to: params.to,
        subject: params.subject,
        text: params.text,
        ...(params.html ? { html: params.html } : {}),
      });
      if (!info?.messageId) {
        return {
          ok: false,
          provider: 'gmail_smtp',
          error: 'Gmail SMTP server did not return a confirmed message ID.',
        };
      }
      return { ok: true, messageId: info.messageId, provider: 'gmail_smtp' };
    } catch (err) {
      const formatted = formatSmtpError(err, env);
      console.error('[SMTP_EMAIL] error:', formatted);
      return { ok: false, provider: 'gmail_smtp', error: formatted };
    }
  }

  if (isResendConfigured(env)) {
    try {
      const resend = new Resend(env.resendApiKey);
      const result = await resend.emails.send({
        from: env.emailFrom,
        to: [params.to],
        subject: params.subject,
        text: params.text,
        ...(params.html ? { html: params.html } : {}),
      });

      if (result.error) {
        return { ok: false, provider: 'resend', error: result.error.message };
      }
      if (!result.data?.id) {
        return {
          ok: false,
          provider: 'resend',
          error: 'Email provider did not confirm message acceptance.',
        };
      }
      return { ok: true, provider: 'resend', messageId: result.data.id };
    } catch (err) {
      return {
        ok: false,
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Failed to send email via Resend.',
      };
    }
  }

  return {
    ok: false,
    provider: 'none',
    error:
      'Emergency email notifications are not configured. Set Gmail SMTP (SMTP_USER/SMTP_PASS) or Resend (RESEND_API_KEY/EMAIL_FROM) in backend/.env.local and call 112 directly.',
  };
}

// Backward-compatible export used across existing modules
export const sendEmailViaResend = sendEmailNotification;

export function buildIncidentKey(scope: string, warningSigns: string[]): string {
  const normalized = warningSigns
    .map((s) => s.trim().toLowerCase())
    .sort()
    .join('|');
  return crypto.createHash('sha256').update(`${scope}:${normalized}`).digest('hex').slice(0, 24);
}

export async function triggerAutomaticAdminEmergencyAlert(params: {
  emergencyId: string;
  scopeKey: string;
  severity: string;
  warningSigns: string[];
  reportedDuration?: string | null;
  severityIndicators?: string[];
  contactDetails?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  locationConsent?: boolean;
  contactConsent?: boolean;
}): Promise<AdminEmailTrackingRecord> {
  const env = getEnv();
  const adminTarget = await resolveEmergencyAdminEmail();
  const nowIso = new Date().toISOString();

  if (!isEmailServiceConfigured(env) || !adminTarget.email) {
    const unconfigured: AdminEmailTrackingRecord = {
      emergencyId: params.emergencyId,
      status: 'unconfigured',
      provider: 'none',
      message:
        'Automatic emergency email is not configured on the server (requires EMERGENCY_ADMIN_EMAIL plus Gmail SMTP or Resend credentials). Call 112 immediately.',
      updatedAt: nowIso,
    };
    adminStatusByEmergencyId.set(params.emergencyId, unconfigured);
    console.warn('[EMERGENCY_EMAIL] unconfigured:', params.emergencyId);
    return unconfigured;
  }

  const incidentKey = buildIncidentKey(params.scopeKey, params.warningSigns);
  const previous = adminIncidentCooldowns.get(incidentKey);
  if (previous && Date.now() - previous < 10 * 60_000) {
    const dup: AdminEmailTrackingRecord = {
      emergencyId: params.emergencyId,
      status: 'duplicate_suppressed',
      message:
        'Admin alert already sent recently for this emergency incident (duplicate alert prevented). Call 112 immediately.',
      updatedAt: nowIso,
    };
    adminStatusByEmergencyId.set(params.emergencyId, dup);
    console.info('[EMERGENCY_EMAIL] duplicate_suppressed:', params.emergencyId);
    return dup;
  }

  // Mark pending immediately and reserve incident cooldown key to prevent parallel duplicate bursts
  adminIncidentCooldowns.set(incidentKey, Date.now());
  const pending: AdminEmailTrackingRecord = {
    emergencyId: params.emergencyId,
    status: 'pending',
    message: 'Sending emergency notification to administrator...',
    updatedAt: nowIso,
  };
  adminStatusByEmergencyId.set(params.emergencyId, pending);

  const { subject, text, html } = buildEmergencyEmailContent({
    emergencyId: params.emergencyId,
    classification: params.severity,
    warningSigns: params.warningSigns,
    reportedDuration: params.reportedDuration,
    severityIndicators: params.severityIndicators,
    detectedAt: nowIso,
    contactDetails: params.contactDetails,
    latitude: params.latitude,
    longitude: params.longitude,
    locationConsent: Boolean(params.locationConsent),
    contactConsent: Boolean(params.contactConsent),
  });

  const runDelivery = (async (): Promise<AdminEmailTrackingRecord> => {
    const res = await sendEmailNotification({
      to: adminTarget.email,
      subject,
      text,
      html,
    });
    const completedAt = new Date().toISOString();
    if (res.ok) {
      const sentRec: AdminEmailTrackingRecord = {
        emergencyId: params.emergencyId,
        status: 'sent',
        provider: res.provider,
        message: `Emergency alert email sent to administrator via ${
          res.provider === 'gmail_smtp' ? 'Gmail SMTP' : 'Resend'
        }.`,
        messageId: res.messageId,
        updatedAt: completedAt,
      };
      adminStatusByEmergencyId.set(params.emergencyId, sentRec);
      console.info(
        '[EMERGENCY_EMAIL] sent:',
        params.emergencyId,
        'provider:',
        res.provider,
        'messageId:',
        res.messageId
      );
      return sentRec;
    }

    // Release cooldown so a genuine failure can be retried
    adminIncidentCooldowns.delete(incidentKey);
    const failedRec: AdminEmailTrackingRecord = {
      emergencyId: params.emergencyId,
      status: 'failed',
      provider: res.provider,
      message: `Admin email notification failed: ${res.error}. Please call 112 directly.`,
      error: res.error,
      updatedAt: completedAt,
    };
    adminStatusByEmergencyId.set(params.emergencyId, failedRec);
    console.error('[EMERGENCY_EMAIL] failed:', params.emergencyId, res.error);
    return failedRec;
  })();

  // Wait briefly (up to 1500ms) so fast SMTP/Resend responses finish inline without delaying emergency advice
  const raceResult = await Promise.race([
    runDelivery,
    new Promise<AdminEmailTrackingRecord>((resolve) =>
      setTimeout(() => resolve(pending), 1500)
    ),
  ]);

  return raceResult;
}
