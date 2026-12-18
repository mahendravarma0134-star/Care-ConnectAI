import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getEnv } from '@/lib/env';
import {
  handleCorsOptions,
  jsonError,
  jsonOk,
  parseJsonBody,
  sanitizeText,
} from '@/lib/http';
import { sendEmailViaResend } from '@/lib/resendEmail';
import { getRequestAuth } from '@/lib/supabase';

const CreateAppointmentSchema = z.object({
  doctorId: z.string().uuid().optional().nullable(),
  doctorName: z.string().trim().min(2).max(120),
  specialty: z.string().trim().max(100).optional().nullable(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
  appointmentTime: z.string().trim().min(2).max(30),
  reason: z.string().trim().max(500).optional().nullable(),
  emailReminderEnabled: z.boolean().optional().default(false),
});

const UpdateAppointmentSchema = z.object({
  id: z.string().uuid(),
  appointmentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  appointmentTime: z.string().trim().min(2).max(30).optional(),
  status: z.enum(['confirmed', 'rescheduled', 'cancelled', 'completed']).optional(),
  emailReminderEnabled: z.boolean().optional(),
});

export async function OPTIONS(req: NextRequest) {
  return handleCorsOptions(req);
}

export async function GET(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError(
      'Supabase is not configured. Add Supabase credentials to .env.local to manage appointments.',
      503,
      { errorCode: 'SUPABASE_NOT_CONFIGURED' },
      req
    );
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(
      auth.authError || 'Authentication required.',
      401,
      { errorCode: 'UNAUTHORIZED' },
      req
    );
  }

  const { data, error } = await auth.supabase
    .from('appointments')
    .select('*')
    .eq('user_id', auth.user.id)
    .order('appointment_date', { ascending: true })
    .order('appointment_time', { ascending: true });

  if (error) {
    return jsonError(
      `Unable to load appointments: ${error.message}`,
      500,
      { errorCode: 'DATABASE_ERROR' },
      req
    );
  }

  return jsonOk({ success: true, appointments: data || [] }, 200, req);
}

export async function POST(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError(
      'Supabase is not configured.',
      503,
      { errorCode: 'SUPABASE_NOT_CONFIGURED' },
      req
    );
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(
      auth.authError || 'Authentication required.',
      401,
      { errorCode: 'UNAUTHORIZED' },
      req
    );
  }

  const parsed = await parseJsonBody(req, CreateAppointmentSchema);
  if (!parsed.ok) return parsed.response;

  const {
    doctorId,
    doctorName,
    specialty,
    appointmentDate,
    appointmentTime,
    reason,
    emailReminderEnabled,
  } = parsed.data;

  // Prevent duplicate active bookings for the same doctor/date/time
  const { data: existing, error: dupErr } = await auth.supabase
    .from('appointments')
    .select('id')
    .eq('user_id', auth.user.id)
    .eq('doctor_name', sanitizeText(doctorName, 120))
    .eq('appointment_date', appointmentDate)
    .eq('appointment_time', sanitizeText(appointmentTime, 30))
    .in('status', ['pending', 'confirmed', 'rescheduled'])
    .maybeSingle();

  if (dupErr) {
    return jsonError(
      `Failed checking slot availability: ${dupErr.message}`,
      500,
      { errorCode: 'DATABASE_ERROR' },
      req
    );
  }

  if (existing) {
    return jsonError(
      'You already have an active appointment with this doctor at the selected date and time.',
      409,
      { errorCode: 'DUPLICATE_APPOINTMENT' },
      req
    );
  }

  const { data: created, error } = await auth.supabase
    .from('appointments')
    .insert({
      user_id: auth.user.id,
      doctor_id: doctorId || null,
      doctor_name: sanitizeText(doctorName, 120),
      specialty: specialty ? sanitizeText(specialty, 100) : null,
      appointment_date: appointmentDate,
      appointment_time: sanitizeText(appointmentTime, 30),
      reason: reason ? sanitizeText(reason, 500) : null,
      status: 'confirmed',
      email_reminder_enabled: emailReminderEnabled,
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      return jsonError(
        'Duplicate appointment slot is not allowed.',
        409,
        { errorCode: 'DUPLICATE_APPOINTMENT' },
        req
      );
    }
    return jsonError(
      `Could not create appointment: ${error.message}`,
      500,
      { errorCode: 'DATABASE_ERROR' },
      req
    );
  }

  let emailStatus: string | null = null;
  if (emailReminderEnabled && auth.user.email) {
    const env = getEnv();
    if (!env.resendApiKey || !env.emailFrom) {
      emailStatus = 'Email reminders are not configured on the server.';
    } else {
      const sendRes = await sendEmailViaResend({
        to: auth.user.email,
        subject: `Appointment Confirmed: ${created.doctor_name} on ${created.appointment_date}`,
        text: `Your appointment with ${created.doctor_name} is confirmed for ${created.appointment_date} at ${created.appointment_time}.\n\nManage or reschedule anytime in Care Connect AI.`,
      });
      if (sendRes.ok) {
        emailStatus = 'Confirmation email sent.';
        await auth.supabase
          .from('appointments')
          .update({ reminder_sent_at: new Date().toISOString() })
          .eq('id', created.id)
          .eq('user_id', auth.user.id);
      } else {
        emailStatus = `Confirmation email failed: ${sendRes.error}`;
      }
    }
  }

  return jsonOk({ success: true, appointment: created, emailStatus }, 201, req);
}

export async function PATCH(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError(
      'Supabase is not configured.',
      503,
      { errorCode: 'SUPABASE_NOT_CONFIGURED' },
      req
    );
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(
      auth.authError || 'Authentication required.',
      401,
      { errorCode: 'UNAUTHORIZED' },
      req
    );
  }

  const parsed = await parseJsonBody(req, UpdateAppointmentSchema);
  if (!parsed.ok) return parsed.response;

  const updates: Record<string, unknown> = {};
  if (parsed.data.appointmentDate) updates.appointment_date = parsed.data.appointmentDate;
  if (parsed.data.appointmentTime) {
    updates.appointment_time = sanitizeText(parsed.data.appointmentTime, 30);
  }
  if (parsed.data.status) updates.status = parsed.data.status;
  if (typeof parsed.data.emailReminderEnabled === 'boolean') {
    updates.email_reminder_enabled = parsed.data.emailReminderEnabled;
  }

  if (Object.keys(updates).length === 0) {
    return jsonError('No fields provided to update.', 400, undefined, req);
  }

  const { data: updated, error } = await auth.supabase
    .from('appointments')
    .update(updates)
    .eq('id', parsed.data.id)
    .eq('user_id', auth.user.id)
    .select('*')
    .maybeSingle();

  if (error) {
    return jsonError(
      `Failed updating appointment: ${error.message}`,
      500,
      { errorCode: 'DATABASE_ERROR' },
      req
    );
  }
  if (!updated) {
    return jsonError('Appointment not found.', 404, { errorCode: 'NOT_FOUND' }, req);
  }

  return jsonOk({ success: true, appointment: updated }, 200, req);
}

export async function DELETE(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError(
      'Supabase is not configured.',
      503,
      { errorCode: 'SUPABASE_NOT_CONFIGURED' },
      req
    );
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(
      auth.authError || 'Authentication required.',
      401,
      { errorCode: 'UNAUTHORIZED' },
      req
    );
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id || !z.string().uuid().safeParse(id).success) {
    return jsonError('Valid appointment id query parameter is required.', 400, undefined, req);
  }

  const { error, count } = await auth.supabase
    .from('appointments')
    .delete({ count: 'exact' })
    .eq('id', id)
    .eq('user_id', auth.user.id);

  if (error) {
    return jsonError(
      `Failed deleting appointment: ${error.message}`,
      500,
      { errorCode: 'DATABASE_ERROR' },
      req
    );
  }
  if (count === 0) {
    return jsonError('Appointment not found.', 404, { errorCode: 'NOT_FOUND' }, req);
  }

  return jsonOk({ success: true, deletedId: id }, 200, req);
}
