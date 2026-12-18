import { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  handleCorsOptions,
  jsonError,
  jsonOk,
  parseJsonBody,
  sanitizeText,
} from '@/lib/http';
import { getRequestAuth } from '@/lib/supabase';

const SymptomEntrySchema = z.object({
  symptomsSummary: z.string().trim().min(2).max(2000),
  duration: z.string().trim().max(100).optional().nullable(),
  reportedSeverity: z.enum(['low', 'moderate', 'urgent', 'critical']).default('moderate'),
  warningSigns: z.array(z.string().trim().max(160)).max(15).optional().default([]),
  aiExplanation: z.string().trim().max(4000).optional().nullable(),
  emergencyDetected: z.boolean().optional().default(false),
});

export async function OPTIONS(req: NextRequest) {
  return handleCorsOptions(req);
}

export async function GET(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError('Supabase is not configured.', 503, { errorCode: 'SUPABASE_NOT_CONFIGURED' }, req);
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(auth.authError || 'Authentication required.', 401, { errorCode: 'UNAUTHORIZED' }, req);
  }

  const { data, error } = await auth.supabase
    .from('symptom_history')
    .select('*')
    .eq('user_id', auth.user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return jsonError(`Unable to load symptom history: ${error.message}`, 500, undefined, req);
  }

  return jsonOk({ success: true, entries: data || [] }, 200, req);
}

export async function POST(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError('Supabase is not configured.', 503, { errorCode: 'SUPABASE_NOT_CONFIGURED' }, req);
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(auth.authError || 'Authentication required.', 401, { errorCode: 'UNAUTHORIZED' }, req);
  }

  const parsed = await parseJsonBody(req, SymptomEntrySchema);
  if (!parsed.ok) return parsed.response;

  const { data: created, error } = await auth.supabase
    .from('symptom_history')
    .insert({
      user_id: auth.user.id,
      symptoms_summary: sanitizeText(parsed.data.symptomsSummary, 2000),
      duration: parsed.data.duration ? sanitizeText(parsed.data.duration, 100) : null,
      reported_severity: parsed.data.reportedSeverity,
      warning_signs: parsed.data.warningSigns.map((s) => sanitizeText(s, 160)),
      ai_explanation: parsed.data.aiExplanation
        ? sanitizeText(parsed.data.aiExplanation, 4000)
        : null,
      emergency_detected: parsed.data.emergencyDetected,
    })
    .select('*')
    .single();

  if (error) {
    return jsonError(`Unable to save symptom entry: ${error.message}`, 500, undefined, req);
  }

  return jsonOk({ success: true, entry: created }, 201, req);
}

export async function DELETE(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError('Supabase is not configured.', 503, { errorCode: 'SUPABASE_NOT_CONFIGURED' }, req);
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(auth.authError || 'Authentication required.', 401, { errorCode: 'UNAUTHORIZED' }, req);
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id || !z.string().uuid().safeParse(id).success) {
    return jsonError('Valid symptom entry id is required.', 400, undefined, req);
  }

  const { error, count } = await auth.supabase
    .from('symptom_history')
    .delete({ count: 'exact' })
    .eq('id', id)
    .eq('user_id', auth.user.id);

  if (error) {
    return jsonError(`Unable to delete symptom entry: ${error.message}`, 500, undefined, req);
  }
  if (count === 0) {
    return jsonError('Symptom entry not found.', 404, undefined, req);
  }

  return jsonOk({ success: true, deletedId: id }, 200, req);
}
