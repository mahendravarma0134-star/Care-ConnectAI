import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { assessEmergencyHybrid } from '@/lib/emergencyRules';
import {
  checkRateLimit,
  getClientKey,
  handleCorsOptions,
  jsonError,
  jsonOk,
  parseJsonBody,
  sanitizeText,
} from '@/lib/http';
import { triggerAutomaticAdminEmergencyAlert } from '@/lib/resendEmail';
import { createSupabaseAdminClient, getRequestAuth } from '@/lib/supabase';

const AssessSchema = z.object({
  message: z.string().trim().min(2).max(4000),
  sessionId: z.string().trim().max(120).optional().nullable(),
  reportedDuration: z.string().trim().max(120).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  locationShared: z.boolean().optional().default(false),
});

export async function OPTIONS(req: NextRequest) {
  return handleCorsOptions(req);
}

export async function POST(req: NextRequest) {
  const auth = await getRequestAuth(req);
  const scopeKey = getClientKey(req, 'emergency-assess', auth.user?.id);
  const rate = checkRateLimit(scopeKey, 30, 60_000);
  if (!rate.allowed) {
    return jsonError(
      'Rate limit exceeded on emergency assessment. If this is an emergency, call 112 immediately.',
      429,
      { errorCode: 'RATE_LIMITED', retryAfterSec: rate.retryAfterSec },
      req
    );
  }

  const parsed = await parseJsonBody(req, AssessSchema);
  if (!parsed.ok) return parsed.response;

  const cleanMessage = sanitizeText(parsed.data.message, 4000);
  const assessment = await assessEmergencyHybrid(cleanMessage);
  const emergencyId = crypto.randomUUID();
  const duration = parsed.data.reportedDuration || assessment.reportedDuration;

  const db = auth.user && auth.supabase ? auth.supabase : createSupabaseAdminClient();
  if (db && (auth.user || assessment.emergencyDetected)) {
    const { error: insertErr } = await db.from('emergency_events').insert({
      id: emergencyId,
      user_id: auth.user?.id || null,
      severity: assessment.severity,
      warning_signs: assessment.warningSigns,
      patient_message_summary: cleanMessage.slice(0, 300),
      latitude: parsed.data.locationShared ? parsed.data.latitude ?? null : null,
      longitude: parsed.data.locationShared ? parsed.data.longitude ?? null : null,
      location_shared: Boolean(
        parsed.data.locationShared &&
          typeof parsed.data.latitude === 'number' &&
          typeof parsed.data.longitude === 'number'
      ),
      consent_status: parsed.data.locationShared ? 'granted' : 'not_requested',
      status: 'detected',
    });
    if (insertErr) {
      console.error('[emergency/assess] failed persisting emergency_events:', insertErr.message);
    }
  }

  // Trigger automatic non-blocking admin email ONLY when genuine emergency detected
  let adminEmailNotification = null;
  if (assessment.emergencyDetected) {
    adminEmailNotification = await triggerAutomaticAdminEmergencyAlert({
      emergencyId,
      scopeKey: auth.user?.id || scopeKey,
      severity: assessment.severity,
      warningSigns:
        assessment.warningSigns.length > 0
          ? assessment.warningSigns
          : ['Potential medical emergency reported'],
      reportedDuration: duration,
      severityIndicators: assessment.severityIndicators,
      contactDetails: auth.user?.email || null,
      latitude: parsed.data.locationShared ? parsed.data.latitude ?? null : null,
      longitude: parsed.data.locationShared ? parsed.data.longitude ?? null : null,
      locationConsent: Boolean(parsed.data.locationShared),
      contactConsent: Boolean(auth.user?.email),
    });
  }

  return jsonOk(
    {
      success: true,
      emergencyId,
      sessionId: parsed.data.sessionId || null,
      emergencyDetected: assessment.emergencyDetected,
      severity: assessment.severity,
      warningSigns: assessment.warningSigns,
      severityIndicators: assessment.severityIndicators,
      reportedDuration: duration,
      detectedLanguage: assessment.detectedLanguage,
      recommendedAction: assessment.recommendedAction,
      showEmergencyAlert: assessment.showEmergencyAlert,
      ruleTriggered: assessment.ruleTriggered,
      aiEvaluated: assessment.aiEvaluated,
      adminEmailNotification,
      ...(assessment.aiNote ? { aiNote: assessment.aiNote } : {}),
    },
    200,
    req
  );
}
