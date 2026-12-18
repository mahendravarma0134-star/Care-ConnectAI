import { NextRequest, NextResponse } from 'next/server';
import type { ZodType, ZodTypeDef } from 'zod';
import { getEnv } from './env';

const rateBuckets = new Map<string, number[]>();

export function buildCorsHeaders(req?: NextRequest): Record<string, string> {
  const env = getEnv();
  const origin = req?.headers.get('origin') || '';
  const allowOrigin =
    origin && env.allowedOrigins.includes(origin) ? origin : env.allowedOrigins[0] || '';

  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'X-Content-Type-Options': 'nosniff',
  };
  if (allowOrigin) {
    headers['Access-Control-Allow-Origin'] = allowOrigin;
    headers['Vary'] = 'Origin';
  }
  return headers;
}

export function jsonOk<T>(data: T, status = 200, req?: NextRequest) {
  return NextResponse.json(data, {
    status,
    headers: buildCorsHeaders(req),
  });
}

export function jsonError(
  error: string,
  status = 400,
  extra?: Record<string, unknown>,
  req?: NextRequest
) {
  return NextResponse.json(
    {
      success: false,
      error,
      ...extra,
    },
    {
      status,
      headers: buildCorsHeaders(req),
    }
  );
}

export function handleCorsOptions(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: buildCorsHeaders(req) });
}

export async function parseJsonBody<T>(
  req: NextRequest,
  schema: ZodType<T, ZodTypeDef, unknown>
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return {
      ok: false,
      response: jsonError('Invalid JSON request body.', 400, { errorCode: 'INVALID_JSON' }, req),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: jsonError(
        'Validation failed.',
        400,
        {
          errorCode: 'VALIDATION_ERROR',
          details: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
        req
      ),
    };
  }

  return { ok: true, data: parsed.data };
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    rateBuckets.set(key, timestamps);
    return { allowed: false, retryAfterSec };
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

export function getClientKey(req: NextRequest, prefix: string, userId?: string): string {
  if (userId) return `${prefix}:user:${userId}`;
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = req.headers.get('x-real-ip')?.trim();
  return `${prefix}:ip:${forwarded || realIp || 'local'}`;
}

export function sanitizeText(input: string, maxLen = 2000): string {
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if ((code >= 0x20 && code !== 0x7f) || code === 0x09 || code === 0x0a || code === 0x0d) {
      out += input[i];
    }
  }
  return out.trim().slice(0, maxLen);
}
