import { NextRequest } from 'next/server';
import { z } from 'zod';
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
} from '@/lib/http';

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
]);

const MAX_AUDIO_BYTES = 8 * 1024 * 1024;

const TranscribeResponseSchema = z.object({
  transcript: z.string(),
  detectedLanguage: z.enum(['en', 'te', 'hi', 'te-en']).default('en'),
});

export async function OPTIONS(req: NextRequest) {
  return handleCorsOptions(req);
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(getClientKey(req, 'voice-transcribe'), 20, 60_000);
  if (!rate.allowed) {
    return jsonError(
      'Too many voice transcription requests. Please wait a moment.',
      429,
      { errorCode: 'RATE_LIMITED', retryAfterSec: rate.retryAfterSec },
      req
    );
  }

  const gemini = getGeminiClient();
  if (!gemini) {
    return jsonError(
      'GEMINI_API_KEY is not configured on the server for voice transcription.',
      503,
      { errorCode: 'GEMINI_NOT_CONFIGURED' },
      req
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return jsonError('Expected multipart/form-data with an audio file.', 400, undefined, req);
  }

  const audio = formData.get('audio');
  const languageHint = String(formData.get('language') || 'auto').trim();

  if (!(audio instanceof File)) {
    return jsonError('Audio recording is required.', 400, undefined, req);
  }

  const baseMime = (audio.type || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_MIMES.has(baseMime)) {
    return jsonError(`Unsupported audio format (${baseMime}).`, 400, undefined, req);
  }

  if (audio.size <= 0 || audio.size > MAX_AUDIO_BYTES) {
    return jsonError('Audio recording must be under 8 MB.', 400, undefined, req);
  }

  try {
    const buffer = Buffer.from(await audio.arrayBuffer());
    const base64Audio = buffer.toString('base64');

    const response = await generateGeminiContentWithRetry(gemini.ai, {
      model: gemini.model,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: baseMime,
                data: base64Audio,
              },
            },
            {
              text: `Transcribe this patient voice message accurately. Spoken language hint: ${languageHint}. Support English, Telugu, Hindi, and Telugu-English mixed speech (Tenglish). Do not invent words if silent or unclear. Respond strictly as JSON with keys: transcript (string), detectedLanguage ("en"|"te"|"hi"|"te-en").`,
            },
          ],
        },
      ],
      config: {
        temperature: 0,
        responseMimeType: 'application/json',
      },
    });

    const raw = response.text?.trim();
    if (!raw) {
      return jsonError('Unable to transcribe audio. Please try speaking again or type your message.', 502, undefined, req);
    }

    const parsed = TranscribeResponseSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) {
      return jsonOk(
        {
          success: true,
          transcript: raw.replace(/[{}"]/g, '').trim(),
          detectedLanguage: 'en',
        },
        200,
        req
      );
    }

    return jsonOk(
      {
        success: true,
        transcript: parsed.data.transcript.trim(),
        detectedLanguage: parsed.data.detectedLanguage,
      },
      200,
      req
    );
  } catch (err) {
    const classified = classifyGeminiError(err);
    return jsonError(classified.message, classified.status, { errorCode: classified.errorCode }, req);
  }
}
