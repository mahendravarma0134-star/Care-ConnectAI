import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  buildMergedAssessment,
  detectMessageLanguage,
} from '@/lib/emergencyRules';
import {
  classifyGeminiError,
  generateGeminiContentWithRetry,
  getGeminiClient,
} from '@/lib/gemini';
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
import { getRequestAuth } from '@/lib/supabase';

const ChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  sessionId: z.string().trim().max(120).optional().nullable(),
  language: z.enum(['auto', 'en', 'te', 'hi']).optional().default('auto'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      })
    )
    .max(20)
    .optional()
    .default([]),
});

const UnifiedGeminiChatSchema = z.object({
  reply: z.string().min(1),
  emergencyDetected: z.boolean(),
  severity: z.enum(['low', 'moderate', 'urgent', 'critical']),
  warningSigns: z.array(z.string()).max(10).default([]),
  severityIndicators: z.array(z.string()).max(10).optional().default([]),
  reportedDuration: z.string().nullable().optional(),
  detectedLanguage: z.enum(['en', 'te', 'hi', 'te-en']).optional(),
  recommendedAction: z.string().optional(),
});

export async function OPTIONS(req: NextRequest) {
  return handleCorsOptions(req);
}

export async function POST(req: NextRequest) {
  const auth = await getRequestAuth(req);
  const scopeKey = getClientKey(req, 'health-chat', auth.user?.id);
  const rate = checkRateLimit(scopeKey, 20, 60_000);
  if (!rate.allowed) {
    return jsonError(
      'Too many messages. Please wait a moment. If this is an emergency, call 112 immediately.',
      429,
      { errorCode: 'RATE_LIMITED', retryAfterSec: rate.retryAfterSec },
      req
    );
  }

  const parsed = await parseJsonBody(req, ChatRequestSchema);
  if (!parsed.ok) return parsed.response;

  const cleanMessage = sanitizeText(parsed.data.message, 4000);
  const requestedLang = parsed.data.language;
  const sessionId = parsed.data.sessionId || crypto.randomUUID();
  const emergencyId = crypto.randomUUID();
  const heuristicLang =
    requestedLang === 'auto'
      ? detectMessageLanguage(cleanMessage)
      : requestedLang;

  // Run deterministic clinical red-flag rules immediately (0ms)
  const deterministicPrecheck = buildMergedAssessment(cleanMessage, null, false);
  const gemini = getGeminiClient();

  if (!gemini) {
    if (deterministicPrecheck.emergencyDetected) {
      const adminEmailNotification = await triggerAutomaticAdminEmergencyAlert({
        emergencyId,
        scopeKey: auth.user?.id || scopeKey,
        severity: deterministicPrecheck.severity,
        warningSigns: deterministicPrecheck.warningSigns,
        reportedDuration: deterministicPrecheck.reportedDuration,
        severityIndicators: deterministicPrecheck.severityIndicators,
        contactDetails: auth.user?.email || null,
        contactConsent: Boolean(auth.user?.email),
        locationConsent: false,
      });

      return jsonOk(
        {
          success: true,
          aiConfigured: false,
          provider: 'gemini',
          detectedLanguage: heuristicLang,
          sessionId,
          emergencyId,
          reply:
            heuristicLang === 'te'
              ? 'అత్యవసర లక్షణాలు గుర్తించబడ్డాయి. AI స్పందన కోసం వేచి ఉండకండి — వెంటనే 112 కు కాల్ చేయండి లేదా సమీప ఆసుపత్రికి వెళ్లండి.'
              : heuristicLang === 'hi'
                ? 'आपातकालीन लक्षण पहचाने गए हैं। AI उत्तर का इंतजार न करें — तुरंत 112 पर कॉल करें या नजदीकी अस्पताल जाएं।'
                : 'Potential emergency warning signs were detected by our safety rules. Do not wait for an AI response — call 112 immediately or seek emergency medical care.',
          emergencyAssessment: deterministicPrecheck,
          adminEmailNotification,
        },
        200,
        req
      );
    }

    return jsonError(
      'AI Health Assistant is not configured on the server. Add GEMINI_API_KEY to backend/.env.local.',
      503,
      {
        errorCode: 'GEMINI_NOT_CONFIGURED',
        aiConfigured: false,
        provider: 'gemini',
        detectedLanguage: heuristicLang,
        sessionId,
        emergencyId,
        emergencyAssessment: deterministicPrecheck,
      },
      req
    );
  }

  try {
    const languageInstruction =
      heuristicLang === 'te'
        ? 'The patient is using Telugu. Reply clearly in simple Telugu (తెలుగు).'
        : heuristicLang === 'te-en'
          ? 'The patient is using Telugu-English mixed language (Tenglish). Reply naturally in easy-to-read Telugu-English mixed style matching their conversational tone.'
          : heuristicLang === 'hi'
            ? 'The patient is using Hindi. Reply clearly in simple Hindi (हिन्दी or clear Hinglish matching their script).'
            : 'Reply in clear, simple English (or match the exact language/script of the patient message).';

    const systemInstruction = [
      'You are Care Connect AI (SWASTHYA), a cautious, empathetic multilingual healthcare assistant.',
      languageInstruction,
      'You MUST respond strictly as a valid JSON object with keys:',
      '- reply (string: helpful patient-facing message)',
      '- emergencyDetected (boolean: true if life-threatening warning signs like severe chest pain/pressure, breathing difficulty, stroke signs, unconsciousness, severe bleeding, seizures, severe allergic reaction, or poisoning cannot be safely ruled out)',
      '- severity ("low"|"moderate"|"urgent"|"critical")',
      '- warningSigns (string[])',
      '- severityIndicators (string[])',
      '- reportedDuration (string|null)',
      '- detectedLanguage ("en"|"te"|"hi"|"te-en")',
      '- recommendedAction (string)',
      'Medical safety rules:',
      '1. Never claim a confirmed diagnosis or prescribe medicines/dosages.',
      '2. Clearly note that this guidance does not replace professional medical care.',
      '3. For ordinary non-emergency symptoms (e.g. mild fever, mild headache), set emergencyDetected=false and ask 1-2 short clarifying follow-up questions.',
      '4. Never give false reassurance when symptoms sound serious or unclear.',
      deterministicPrecheck.emergencyDetected
        ? `CRITICAL SAFETY RULE MATCHED (${deterministicPrecheck.warningSigns.join(', ')}): You MUST set emergencyDetected=true, severity="critical", and lead "reply" immediately with calling 112 in India without delaying for extra questions.`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    const contents = [
      ...parsed.data.history.map((h) => ({
        role: h.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: sanitizeText(h.content, 2000) }],
      })),
      {
        role: 'user' as const,
        parts: [{ text: cleanMessage }],
      },
    ];

    const response = await generateGeminiContentWithRetry(gemini.ai, {
      model: gemini.model,
      contents,
      config: {
        systemInstruction,
        temperature: 0.25,
        maxOutputTokens: 900,
        responseMimeType: 'application/json',
      },
    });

    const rawText = response.text?.trim() || '';
    let reply = '';
    let finalAssessment = deterministicPrecheck;

    try {
      const parsedJson = UnifiedGeminiChatSchema.safeParse(JSON.parse(rawText));
      if (parsedJson.success) {
        reply = parsedJson.data.reply.trim();
        finalAssessment = buildMergedAssessment(cleanMessage, parsedJson.data, true);
      } else {
        reply = rawText || 'Unable to generate a response at this moment. Please consult a qualified doctor.';
      }
    } catch {
      reply = rawText || 'Unable to generate a response at this moment. Please consult a qualified doctor.';
    }

    const replyLang =
      requestedLang === 'auto' ? finalAssessment.detectedLanguage : requestedLang;

    if (auth.user && auth.supabase) {
      await auth.supabase.from('chat_sessions').upsert(
        {
          id: sessionId,
          user_id: auth.user.id,
          title: cleanMessage.slice(0, 60),
          language: replyLang === 'te' || replyLang === 'te-en' ? 'te' : 'en',
        },
        { onConflict: 'id' }
      );

      await auth.supabase.from('chat_messages').insert([
        {
          session_id: sessionId,
          user_id: auth.user.id,
          role: 'user',
          content: cleanMessage,
          emergency_detected: finalAssessment.emergencyDetected,
          severity: finalAssessment.severity,
          warning_signs: finalAssessment.warningSigns,
        },
        {
          session_id: sessionId,
          user_id: auth.user.id,
          role: 'assistant',
          content: reply,
          emergency_detected: finalAssessment.emergencyDetected,
          severity: finalAssessment.severity,
          warning_signs: finalAssessment.warningSigns,
        },
      ]);
    }

    // Trigger automatic non-blocking admin email ONLY on genuine emergency
    let adminEmailNotification = null;
    if (finalAssessment.emergencyDetected) {
      if (auth.user && auth.supabase) {
        await auth.supabase.from('emergency_events').insert({
          id: emergencyId,
          user_id: auth.user.id,
          severity: finalAssessment.severity,
          warning_signs: finalAssessment.warningSigns,
          patient_message_summary: cleanMessage.slice(0, 300),
          consent_status: 'not_requested',
          status: 'detected',
        });
      }

      adminEmailNotification = await triggerAutomaticAdminEmergencyAlert({
        emergencyId,
        scopeKey: auth.user?.id || scopeKey,
        severity: finalAssessment.severity,
        warningSigns:
          finalAssessment.warningSigns.length > 0
            ? finalAssessment.warningSigns
            : ['Potential medical emergency reported'],
        reportedDuration: finalAssessment.reportedDuration,
        severityIndicators: finalAssessment.severityIndicators,
        contactDetails: auth.user?.email || null,
        contactConsent: Boolean(auth.user?.email),
        locationConsent: false,
      });
    }

    return jsonOk(
      {
        success: true,
        aiConfigured: true,
        provider: 'gemini',
        model: gemini.model,
        detectedLanguage: replyLang,
        sessionId,
        emergencyId,
        reply,
        emergencyAssessment: finalAssessment,
        adminEmailNotification,
      },
      200,
      req
    );
  } catch (err) {
    const classified = classifyGeminiError(err);
    if (deterministicPrecheck.emergencyDetected) {
      const adminEmailNotification = await triggerAutomaticAdminEmergencyAlert({
        emergencyId,
        scopeKey: auth.user?.id || scopeKey,
        severity: deterministicPrecheck.severity,
        warningSigns: deterministicPrecheck.warningSigns,
        reportedDuration: deterministicPrecheck.reportedDuration,
        severityIndicators: deterministicPrecheck.severityIndicators,
        contactDetails: auth.user?.email || null,
        contactConsent: Boolean(auth.user?.email),
        locationConsent: false,
      });

      return jsonOk(
        {
          success: true,
          aiConfigured: true,
          provider: 'gemini',
          detectedLanguage: heuristicLang,
          sessionId,
          emergencyId,
          reply:
            heuristicLang === 'te'
              ? 'అత్యవసర లక్షణాలు గుర్తించబడ్డాయి. AI స్పందన కోసం వేచి ఉండకండి — వెంటనే 112 కు కాల్ చేయండి లేదా సమీప ఆసుపత్రికి వెళ్లండి.'
              : heuristicLang === 'hi'
                ? 'आपातकालीन लक्षण पहचाने गए हैं। AI उत्तर का इंतजार न करें — तुरंत 112 पर कॉल करें या नजदीकी अस्पताल जाएं।'
                : 'Potential emergency warning signs were detected by our safety rules. Do not wait for an AI response — call 112 immediately or seek emergency medical care.',
          emergencyAssessment: deterministicPrecheck,
          adminEmailNotification,
          fallbackReason: classified.errorCode,
        },
        200,
        req
      );
    }

    return jsonError(
      classified.message,
      classified.status,
      {
        errorCode: classified.errorCode,
        aiConfigured: true,
        provider: 'gemini',
        detectedLanguage: heuristicLang,
        sessionId,
        emergencyId,
        emergencyAssessment: deterministicPrecheck,
      },
      req
    );
  }
}
