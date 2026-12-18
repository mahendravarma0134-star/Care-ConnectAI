import { GoogleGenAI, type GenerateContentParameters } from '@google/genai';
import { getEnv } from './env';

let cachedFallbackModel: string | null = null;

export function getGeminiClient(): {
  ai: GoogleGenAI;
  model: string;
} | null {
  const env = getEnv();
  if (!env.geminiApiKey) return null;
  return {
    ai: new GoogleGenAI({ apiKey: env.geminiApiKey }),
    model: cachedFallbackModel || env.geminiModel,
  };
}

export async function generateGeminiContentWithRetry(
  ai: GoogleGenAI,
  params: GenerateContentParameters,
  retries = 2
) {
  let activeModel = params.model;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries + 1; attempt += 1) {
    try {
      return await ai.models.generateContent({
        ...params,
        model: activeModel,
      });
    } catch (err) {
      lastError = err;
      const errObj = err as { status?: number; message?: string };
      const status = errObj?.status;
      const msg = (errObj?.message || (err instanceof Error ? err.message : '')).toLowerCase();

      // If gemini-2.5-flash is unavailable (404) for this API key, seamlessly fall back to gemini-3.5-flash-lite
      if (
        (status === 404 || msg.includes('no longer available') || msg.includes('not_found')) &&
        activeModel !== 'gemini-3.5-flash-lite'
      ) {
        activeModel = 'gemini-3.5-flash-lite';
        cachedFallbackModel = 'gemini-3.5-flash-lite';
        continue;
      }

      const isTransient =
        status === 500 ||
        status === 502 ||
        status === 503 ||
        status === 504 ||
        status === undefined ||
        msg.includes('unavailable') ||
        msg.includes('overloaded') ||
        msg.includes('high demand') ||
        msg.includes('fetch failed') ||
        msg.includes('etimedout');
      if (!isTransient || attempt >= retries) {
        throw err;
      }

      // If primary Flash-Lite hits transient 503/504 high demand, try backup Flash-Lite on final retry
      if (attempt >= 1 && activeModel === 'gemini-3.5-flash-lite') {
        activeModel = 'gemini-3.1-flash-lite';
      }
      await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
    }
  }
  throw lastError;
}

export function classifyGeminiError(err: unknown): {
  status: number;
  errorCode: string;
  message: string;
} {
  const errObj = err as { status?: number; message?: string };
  const rawMessage = errObj?.message || (err instanceof Error ? err.message : '');
  const lower = rawMessage.toLowerCase();

  if (
    errObj?.status === 401 ||
    errObj?.status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthorized')
  ) {
    return {
      status: 401,
      errorCode: 'GEMINI_INVALID_KEY',
      message:
        'Google Gemini rejected your API key. Open backend/.env.local and check that GEMINI_API_KEY is copied completely without spaces or quotes.',
    };
  }

  if (
    errObj?.status === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      status: 429,
      errorCode: 'GEMINI_RATE_LIMITED',
      message:
        'Gemini rate limit or quota exceeded (429). Please wait a moment and try again, or check your Google AI Studio quota.',
    };
  }

  if (
    errObj?.status === 503 ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('high demand')
  ) {
    return {
      status: 503,
      errorCode: 'GEMINI_UNAVAILABLE',
      message:
        'Google Gemini is temporarily busy due to high demand. Please retry in a few seconds. If this is an emergency, call 112 immediately.',
    };
  }

  if (
    lower.includes('fetch failed') ||
    lower.includes('enotfound') ||
    lower.includes('econnrefused') ||
    lower.includes('etimedout') ||
    lower.includes('network')
  ) {
    return {
      status: 502,
      errorCode: 'GEMINI_NETWORK_ERROR',
      message:
        'Unable to reach Google Gemini servers due to a network error. Please check your internet connection and try again.',
    };
  }

  return {
    status: 502,
    errorCode: 'GEMINI_ERROR',
    message: rawMessage
      ? `Gemini AI service error: ${rawMessage}`
      : 'Gemini AI request failed. Please try again.',
  };
}
