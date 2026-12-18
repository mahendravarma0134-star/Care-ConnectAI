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

const CreateReminderSchema = z.object({
  medicineName: z.string().trim().min(1).max(120),
  dosage: z.string().trim().min(1).max(80),
  scheduleLabel: z.string().trim().min(1).max(100),
  reminderTime: z.string().trim().min(1).max(30),
  notes: z.string().trim().max(300).optional().nullable(),
});

const UpdateReminderSchema = z.object({
  id: z.string().uuid(),
  lastStatus: z.enum(['taken', 'skipped']).optional(),
  isActive: z.boolean().optional(),
  reminderTime: z.string().trim().min(1).max(30).optional(),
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
    .from('medication_reminders')
    .select('*')
    .eq('user_id', auth.user.id)
    .order('reminder_time', { ascending: true });

  if (error) {
    return jsonError(`Unable to fetch medication reminders: ${error.message}`, 500, undefined, req);
  }

  return jsonOk({ success: true, reminders: data || [] }, 200, req);
}

export async function POST(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError('Supabase is not configured.', 503, { errorCode: 'SUPABASE_NOT_CONFIGURED' }, req);
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(auth.authError || 'Authentication required.', 401, { errorCode: 'UNAUTHORIZED' }, req);
  }

  const parsed = await parseJsonBody(req, CreateReminderSchema);
  if (!parsed.ok) return parsed.response;

  const { data: created, error } = await auth.supabase
    .from('medication_reminders')
    .insert({
      user_id: auth.user.id,
      medicine_name: sanitizeText(parsed.data.medicineName, 120),
      dosage: sanitizeText(parsed.data.dosage, 80),
      schedule_label: sanitizeText(parsed.data.scheduleLabel, 100),
      reminder_time: sanitizeText(parsed.data.reminderTime, 30),
      notes: parsed.data.notes ? sanitizeText(parsed.data.notes, 300) : null,
      is_active: true,
    })
    .select('*')
    .single();

  if (error) {
    return jsonError(`Could not save medication reminder: ${error.message}`, 500, undefined, req);
  }

  return jsonOk({ success: true, reminder: created }, 201, req);
}

export async function PATCH(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError('Supabase is not configured.', 503, { errorCode: 'SUPABASE_NOT_CONFIGURED' }, req);
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(auth.authError || 'Authentication required.', 401, { errorCode: 'UNAUTHORIZED' }, req);
  }

  const parsed = await parseJsonBody(req, UpdateReminderSchema);
  if (!parsed.ok) return parsed.response;

  const updates: Record<string, unknown> = {};
  if (parsed.data.lastStatus) {
    updates.last_status = parsed.data.lastStatus;
    updates.last_action_at = new Date().toISOString();
  }
  if (typeof parsed.data.isActive === 'boolean') updates.is_active = parsed.data.isActive;
  if (parsed.data.reminderTime) updates.reminder_time = sanitizeText(parsed.data.reminderTime, 30);

  const { data: updated, error } = await auth.supabase
    .from('medication_reminders')
    .update(updates)
    .eq('id', parsed.data.id)
    .eq('user_id', auth.user.id)
    .select('*')
    .maybeSingle();

  if (error) {
    return jsonError(`Could not update medication reminder: ${error.message}`, 500, undefined, req);
  }
  if (!updated) {
    return jsonError('Medication reminder not found.', 404, undefined, req);
  }

  return jsonOk({ success: true, reminder: updated }, 200, req);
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
    return jsonError('Valid reminder id is required.', 400, undefined, req);
  }

  const { error, count } = await auth.supabase
    .from('medication_reminders')
    .delete({ count: 'exact' })
    .eq('id', id)
    .eq('user_id', auth.user.id);

  if (error) {
    return jsonError(`Could not delete reminder: ${error.message}`, 500, undefined, req);
  }
  if (count === 0) {
    return jsonError('Medication reminder not found.', 404, undefined, req);
  }

  return jsonOk({ success: true, deletedId: id }, 200, req);
}
