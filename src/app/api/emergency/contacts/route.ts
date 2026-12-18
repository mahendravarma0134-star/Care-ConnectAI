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

const CreateContactSchema = z.object({
  contactName: z.string().trim().min(2).max(120),
  relationship: z.string().trim().max(60).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().email().max(160),
  notifyOnCritical: z.boolean().default(true),
  notifyOnUrgent: z.boolean().default(false),
  allowLocationSharing: z.boolean().default(false),
  consentGranted: z.boolean().default(false),
});

const UpdateContactSchema = z.object({
  id: z.string().uuid(),
  contactName: z.string().trim().min(2).max(120).optional(),
  relationship: z.string().trim().max(60).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().email().max(160).optional(),
  isVerified: z.boolean().optional(),
  notifyOnCritical: z.boolean().optional(),
  notifyOnUrgent: z.boolean().optional(),
  allowLocationSharing: z.boolean().optional(),
  consentGranted: z.boolean().optional(),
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
    .from('emergency_contacts')
    .select('*')
    .eq('user_id', auth.user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return jsonError(`Unable to load emergency contacts: ${error.message}`, 500, undefined, req);
  }

  return jsonOk({ success: true, contacts: data || [] }, 200, req);
}

export async function POST(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError('Supabase is not configured.', 503, { errorCode: 'SUPABASE_NOT_CONFIGURED' }, req);
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(auth.authError || 'Authentication required.', 401, { errorCode: 'UNAUTHORIZED' }, req);
  }

  const parsed = await parseJsonBody(req, CreateContactSchema);
  if (!parsed.ok) return parsed.response;

  const { data: created, error } = await auth.supabase
    .from('emergency_contacts')
    .insert({
      user_id: auth.user.id,
      contact_name: sanitizeText(parsed.data.contactName, 120),
      relationship: parsed.data.relationship ? sanitizeText(parsed.data.relationship, 60) : null,
      phone: parsed.data.phone ? sanitizeText(parsed.data.phone, 30) : null,
      email: parsed.data.email.toLowerCase(),
      is_verified: false,
      notify_on_critical: parsed.data.notifyOnCritical,
      notify_on_urgent: parsed.data.notifyOnUrgent,
      allow_location_sharing: parsed.data.allowLocationSharing,
      consent_granted: parsed.data.consentGranted,
    })
    .select('*')
    .single();

  if (error) {
    return jsonError(`Could not add contact: ${error.message}`, 500, undefined, req);
  }

  return jsonOk({ success: true, contact: created }, 201, req);
}

export async function PATCH(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError('Supabase is not configured.', 503, { errorCode: 'SUPABASE_NOT_CONFIGURED' }, req);
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(auth.authError || 'Authentication required.', 401, { errorCode: 'UNAUTHORIZED' }, req);
  }

  const parsed = await parseJsonBody(req, UpdateContactSchema);
  if (!parsed.ok) return parsed.response;

  const updates: Record<string, unknown> = {};
  if (parsed.data.contactName !== undefined) updates.contact_name = sanitizeText(parsed.data.contactName, 120);
  if (parsed.data.relationship !== undefined) {
    updates.relationship = parsed.data.relationship ? sanitizeText(parsed.data.relationship, 60) : null;
  }
  if (parsed.data.phone !== undefined) updates.phone = parsed.data.phone ? sanitizeText(parsed.data.phone, 30) : null;
  if (parsed.data.email !== undefined) updates.email = parsed.data.email.toLowerCase();
  if (parsed.data.isVerified !== undefined) updates.is_verified = parsed.data.isVerified;
  if (parsed.data.notifyOnCritical !== undefined) updates.notify_on_critical = parsed.data.notifyOnCritical;
  if (parsed.data.notifyOnUrgent !== undefined) updates.notify_on_urgent = parsed.data.notifyOnUrgent;
  if (parsed.data.allowLocationSharing !== undefined) updates.allow_location_sharing = parsed.data.allowLocationSharing;
  if (parsed.data.consentGranted !== undefined) updates.consent_granted = parsed.data.consentGranted;

  const { data: updated, error } = await auth.supabase
    .from('emergency_contacts')
    .update(updates)
    .eq('id', parsed.data.id)
    .eq('user_id', auth.user.id)
    .select('*')
    .maybeSingle();

  if (error) {
    return jsonError(`Could not update contact: ${error.message}`, 500, undefined, req);
  }
  if (!updated) {
    return jsonError('Emergency contact not found.', 404, undefined, req);
  }

  return jsonOk({ success: true, contact: updated }, 200, req);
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
    return jsonError('Valid contact id is required.', 400, undefined, req);
  }

  const { error, count } = await auth.supabase
    .from('emergency_contacts')
    .delete({ count: 'exact' })
    .eq('id', id)
    .eq('user_id', auth.user.id);

  if (error) {
    return jsonError(`Could not delete contact: ${error.message}`, 500, undefined, req);
  }
  if (count === 0) {
    return jsonError('Emergency contact not found.', 404, undefined, req);
  }

  return jsonOk({ success: true, deletedId: id }, 200, req);
}
