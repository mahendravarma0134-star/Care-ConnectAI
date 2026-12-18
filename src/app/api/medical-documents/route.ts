import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { classifyGeminiError, getGeminiClient } from '@/lib/gemini';
import {
  handleCorsOptions,
  jsonError,
  jsonOk,
  parseJsonBody,
  sanitizeText,
} from '@/lib/http';
import { getRequestAuth } from '@/lib/supabase';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const MAX_BYTES = 10 * 1024 * 1024;

const ExplainSchema = z.object({
  id: z.string().uuid(),
  reportSummaryText: z.string().trim().min(5).max(4000),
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

  const { data: docs, error } = await auth.supabase
    .from('medical_documents')
    .select('*')
    .eq('user_id', auth.user.id)
    .order('report_date', { ascending: false });

  if (error) {
    return jsonError(`Unable to fetch medical documents: ${error.message}`, 500, undefined, req);
  }

  const documents = await Promise.all(
    (docs || []).map(async (doc) => {
      const { data: signed } = await auth.supabase!.storage
        .from('medical-reports')
        .createSignedUrl(doc.storage_path, 600);
      return {
        ...doc,
        signedUrl: signed?.signedUrl || null,
      };
    })
  );

  return jsonOk({ success: true, documents }, 200, req);
}

export async function POST(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError('Supabase is not configured.', 503, { errorCode: 'SUPABASE_NOT_CONFIGURED' }, req);
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(auth.authError || 'Authentication required.', 401, { errorCode: 'UNAUTHORIZED' }, req);
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return jsonError('Expected multipart/form-data request.', 400, undefined, req);
  }

  const file = formData.get('file');
  const title = sanitizeText(String(formData.get('title') || ''), 160);
  const reportDate = String(formData.get('reportDate') || '').trim();

  if (!(file instanceof File)) {
    return jsonError('Please attach a PDF or image report file.', 400, undefined, req);
  }
  if (!title || title.length < 2) {
    return jsonError('Report title is required.', 400, undefined, req);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reportDate)) {
    return jsonError('Valid reportDate (YYYY-MM-DD) is required.', 400, undefined, req);
  }
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return jsonError('Only PDF, PNG, JPEG, or WebP files are allowed.', 400, undefined, req);
  }
  if (file.size <= 0 || file.size > MAX_BYTES) {
    return jsonError('File size must be between 1 byte and 10 MB.', 400, undefined, req);
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
  const storagePath = `${auth.user.id}/${crypto.randomUUID()}-${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await auth.supabase.storage
    .from('medical-reports')
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadErr) {
    return jsonError(`Storage upload failed: ${uploadErr.message}`, 500, undefined, req);
  }

  const { data: created, error: dbErr } = await auth.supabase
    .from('medical_documents')
    .insert({
      user_id: auth.user.id,
      title,
      report_date: reportDate,
      file_name: safeName,
      mime_type: file.type,
      file_size_bytes: file.size,
      storage_path: storagePath,
    })
    .select('*')
    .single();

  if (dbErr) {
    await auth.supabase.storage.from('medical-reports').remove([storagePath]);
    return jsonError(`Database save failed: ${dbErr.message}`, 500, undefined, req);
  }

  const { data: signed } = await auth.supabase.storage
    .from('medical-reports')
    .createSignedUrl(storagePath, 600);

  return jsonOk(
    {
      success: true,
      document: {
        ...created,
        signedUrl: signed?.signedUrl || null,
      },
    },
    201,
    req
  );
}

export async function PATCH(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError('Supabase is not configured.', 503, { errorCode: 'SUPABASE_NOT_CONFIGURED' }, req);
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(auth.authError || 'Authentication required.', 401, { errorCode: 'UNAUTHORIZED' }, req);
  }

  const parsed = await parseJsonBody(req, ExplainSchema);
  if (!parsed.ok) return parsed.response;

  const gemini = getGeminiClient();
  if (!gemini) {
    return jsonError(
      'GEMINI_API_KEY is not configured on the server for report terminology explanation.',
      503,
      { errorCode: 'GEMINI_NOT_CONFIGURED' },
      req
    );
  }

  let explanation: string | undefined;
  try {
    const response = await gemini.ai.models.generateContent({
      model: gemini.model,
      contents: sanitizeText(parsed.data.reportSummaryText, 4000),
      config: {
        temperature: 0.2,
        maxOutputTokens: 500,
        systemInstruction:
          'Explain medical report terms in clear, educational language for a layperson. Explicitly remind the patient that this is educational information only and must be reviewed by their doctor. Never diagnose conditions or prescribe treatments.',
      },
    });
    explanation = response.text?.trim();
  } catch (err) {
    const classified = classifyGeminiError(err);
    return jsonError(classified.message, classified.status, { errorCode: classified.errorCode }, req);
  }
  if (!explanation) {
    return jsonError('Unable to generate educational explanation.', 502, undefined, req);
  }

  const { data: updated, error } = await auth.supabase
    .from('medical_documents')
    .update({ ai_educational_explanation: explanation })
    .eq('id', parsed.data.id)
    .eq('user_id', auth.user.id)
    .select('*')
    .maybeSingle();

  if (error) {
    return jsonError(`Could not save explanation: ${error.message}`, 500, undefined, req);
  }
  if (!updated) {
    return jsonError('Document not found.', 404, undefined, req);
  }

  return jsonOk({ success: true, document: updated }, 200, req);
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
    return jsonError('Valid document id is required.', 400, undefined, req);
  }

  const { data: doc, error: fetchErr } = await auth.supabase
    .from('medical_documents')
    .select('id, storage_path')
    .eq('id', id)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (fetchErr) {
    return jsonError(`Lookup failed: ${fetchErr.message}`, 500, undefined, req);
  }
  if (!doc) {
    return jsonError('Medical document not found.', 404, undefined, req);
  }

  await auth.supabase.storage.from('medical-reports').remove([doc.storage_path]);
  const { error: delErr } = await auth.supabase
    .from('medical_documents')
    .delete()
    .eq('id', id)
    .eq('user_id', auth.user.id);

  if (delErr) {
    return jsonError(`Delete failed: ${delErr.message}`, 500, undefined, req);
  }

  return jsonOk({ success: true, deletedId: id }, 200, req);
}
