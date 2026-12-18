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

const ProfileSchema = z.object({
  fullName: z.string().trim().max(120).optional().nullable(),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable()
    .or(z.literal('')),
  age: z.number().int().min(0).max(130).optional().nullable(),
  gender: z.string().trim().max(40).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  bloodGroup: z.string().trim().max(10).optional().nullable(),
  knownAllergies: z.array(z.string().trim().max(100)).max(30).optional().default([]),
  existingConditions: z.array(z.string().trim().max(100)).max(30).optional().default([]),
  currentMedications: z.array(z.string().trim().max(100)).max(30).optional().default([]),
  preferredHospital: z.string().trim().max(160).optional().nullable(),
  preferredLanguage: z.enum(['en', 'te']).optional().default('en'),
  emergencyShareConsent: z.boolean().optional().default(false),
  consents: z
    .object({
      location_sharing: z.boolean().optional(),
      trusted_contact_alerts: z.boolean().optional(),
      hospital_emergency_alerts: z.boolean().optional(),
      appointment_email_reminders: z.boolean().optional(),
    })
    .optional(),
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

  const [{ data: profile, error: profErr }, { data: consents }] = await Promise.all([
    auth.supabase.from('profiles').select('*').eq('id', auth.user.id).maybeSingle(),
    auth.supabase
      .from('patient_consents')
      .select('consent_type, granted, granted_at, revoked_at')
      .eq('user_id', auth.user.id),
  ]);

  if (profErr) {
    return jsonError(`Unable to load profile: ${profErr.message}`, 500, undefined, req);
  }

  return jsonOk(
    {
      success: true,
      profile: profile || null,
      consents: consents || [],
    },
    200,
    req
  );
}

export async function PUT(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError('Supabase is not configured.', 503, { errorCode: 'SUPABASE_NOT_CONFIGURED' }, req);
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(auth.authError || 'Authentication required.', 401, { errorCode: 'UNAUTHORIZED' }, req);
  }

  const parsed = await parseJsonBody(req, ProfileSchema);
  if (!parsed.ok) return parsed.response;

  const p = parsed.data;
  const { data: saved, error } = await auth.supabase
    .from('profiles')
    .upsert(
      {
        id: auth.user.id,
        full_name: p.fullName ? sanitizeText(p.fullName, 120) : null,
        date_of_birth: p.dateOfBirth || null,
        age: p.age ?? null,
        gender: p.gender ? sanitizeText(p.gender, 40) : null,
        phone: p.phone ? sanitizeText(p.phone, 30) : null,
        blood_group: p.bloodGroup ? sanitizeText(p.bloodGroup, 10) : null,
        known_allergies: p.knownAllergies.map((s) => sanitizeText(s, 100)).filter(Boolean),
        existing_conditions: p.existingConditions.map((s) => sanitizeText(s, 100)).filter(Boolean),
        current_medications: p.currentMedications.map((s) => sanitizeText(s, 100)).filter(Boolean),
        preferred_hospital: p.preferredHospital ? sanitizeText(p.preferredHospital, 160) : null,
        preferred_language: p.preferredLanguage,
        emergency_share_consent: p.emergencyShareConsent,
      },
      { onConflict: 'id' }
    )
    .select('*')
    .single();

  if (error) {
    return jsonError(`Unable to save profile: ${error.message}`, 500, undefined, req);
  }

  if (p.consents) {
    const now = new Date().toISOString();
    const entries = Object.entries(p.consents).filter(
      ([, v]) => typeof v === 'boolean'
    );
    for (const [consentType, granted] of entries) {
      await auth.supabase.from('patient_consents').upsert(
        {
          user_id: auth.user.id,
          consent_type: consentType,
          granted,
          granted_at: granted ? now : null,
          revoked_at: granted ? null : now,
          updated_at: now,
        },
        { onConflict: 'user_id,consent_type' }
      );
    }
  }

  return jsonOk({ success: true, profile: saved }, 200, req);
}

export async function DELETE(req: NextRequest) {
  const auth = await getRequestAuth(req);
  if (!auth.configured) {
    return jsonError('Supabase is not configured.', 503, { errorCode: 'SUPABASE_NOT_CONFIGURED' }, req);
  }
  if (!auth.user || !auth.supabase) {
    return jsonError(auth.authError || 'Authentication required.', 401, { errorCode: 'UNAUTHORIZED' }, req);
  }

  const { error } = await auth.supabase
    .from('profiles')
    .delete()
    .eq('id', auth.user.id);

  if (error) {
    return jsonError(`Unable to delete emergency profile: ${error.message}`, 500, undefined, req);
  }

  return jsonOk({ success: true }, 200, req);
}
