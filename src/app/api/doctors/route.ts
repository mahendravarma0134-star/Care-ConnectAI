import { NextRequest } from 'next/server';
import { handleCorsOptions, jsonError, jsonOk } from '@/lib/http';
import { createSupabaseUserClient } from '@/lib/supabase';

export async function OPTIONS(req: NextRequest) {
  return handleCorsOptions(req);
}

export async function GET(req: NextRequest) {
  const supabase = createSupabaseUserClient();
  if (!supabase) {
    return jsonError(
      'Supabase is not configured. Configure SUPABASE_URL and SUPABASE_ANON_KEY in .env.local to load the doctors directory.',
      503,
      { errorCode: 'SUPABASE_NOT_CONFIGURED', configured: false, doctors: [] },
      req
    );
  }

  const specialty = req.nextUrl.searchParams.get('specialty')?.trim();
  let query = supabase
    .from('doctors')
    .select(
      'id, full_name, specialty, qualification, hospital_name, city, languages, consultation_fee_inr, available_days, available_slots, is_active'
    )
    .eq('is_active', true)
    .order('full_name', { ascending: true });

  if (specialty && specialty.toLowerCase() !== 'all') {
    query = query.ilike('specialty', `%${specialty}%`);
  }

  const { data, error } = await query;
  if (error) {
    return jsonError(
      `Failed to fetch doctors: ${error.message}`,
      500,
      { errorCode: 'DATABASE_ERROR', doctors: [] },
      req
    );
  }

  return jsonOk({ success: true, configured: true, doctors: data || [] }, 200, req);
}
