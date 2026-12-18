import { NextRequest } from 'next/server';
import { getEnv, getServiceStatus } from '@/lib/env';
import { handleCorsOptions, jsonOk } from '@/lib/http';
import { verifySmtpConnection } from '@/lib/resendEmail';
import { createSupabaseUserClient } from '@/lib/supabase';

export async function OPTIONS(req: NextRequest) {
  return handleCorsOptions(req);
}

async function verifySupabaseLive() {
  const client = createSupabaseUserClient();
  if (!client) {
    return {
      configured: false,
      reachable: false,
      schemaApplied: false,
      doctorsCount: 0,
      message: 'Supabase URL or anon key is not configured yet.',
    };
  }

  try {
    const { count, error } = await client
      .from('doctors')
      .select('id', { count: 'exact', head: true });

    if (error) {
      const msg = error.message || 'Database check returned an error.';
      const missingTable =
        msg.toLowerCase().includes('does not exist') ||
        msg.toLowerCase().includes('could not find the table') ||
        error.code === 'PGRST205';
      return {
        configured: true,
        reachable: true,
        schemaApplied: !missingTable,
        doctorsCount: 0,
        message: missingTable
          ? 'Connected to Supabase, but schema tables are missing. Run supabase/migrations/001_care_connect_schema.sql.'
          : `Supabase query check returned: ${msg}`,
      };
    }

    return {
      configured: true,
      reachable: true,
      schemaApplied: true,
      doctorsCount: count ?? 0,
      message: 'Connected cleanly to Supabase PostgreSQL Free plan schema.',
    };
  } catch (err) {
    return {
      configured: true,
      reachable: false,
      schemaApplied: false,
      doctorsCount: 0,
      message: err instanceof Error ? err.message : 'Unable to reach Supabase.',
    };
  }
}

async function verifyGooglePlacesLive() {
  const env = getEnv();
  if (!env.googleMapsApiKey) {
    return {
      configured: false,
      liveOk: false,
      fallbackReady: true,
      message:
        'GOOGLE_MAPS_API_KEY is not set; OpenStreetMap Overpass no-billing fallback is active.',
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': env.googleMapsApiKey,
        'X-Goog-FieldMask': 'places.id,places.displayName',
      },
      body: JSON.stringify({
        textQuery: 'hospital',
        maxResultCount: 1,
      }),
    });
    clearTimeout(timer);

    if (res.ok) {
      return {
        configured: true,
        liveOk: true,
        fallbackReady: true,
        message: 'Google Places API (New) responded successfully.',
      };
    }

    const body = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    return {
      configured: true,
      liveOk: false,
      httpStatus: res.status,
      fallbackReady: true,
      message:
        body.error?.message ||
        `Google Places returned HTTP ${res.status}; OpenStreetMap Overpass fallback will cover requests.`,
    };
  } catch (err) {
    return {
      configured: true,
      liveOk: false,
      fallbackReady: true,
      message:
        err instanceof Error
          ? `${err.message}; OpenStreetMap Overpass fallback is active.`
          : 'Google Places unreachable; fallback is active.',
    };
  }
}

export async function GET(req: NextRequest) {
  const services = getServiceStatus();
  const verifyFlag = req.nextUrl.searchParams.get('verify');

  if (verifyFlag === '1' || verifyFlag === 'true') {
    const [supabaseCheck, googlePlacesCheck, emailCheck] = await Promise.all([
      verifySupabaseLive(),
      verifyGooglePlacesLive(),
      verifySmtpConnection(),
    ]);

    return jsonOk(
      {
        success: true,
        status: 'ok',
        service: 'care-connect-ai-backend',
        timestamp: new Date().toISOString(),
        services,
        verification: {
          supabase: supabaseCheck,
          googlePlaces: googlePlacesCheck,
          email: emailCheck,
        },
      },
      200,
      req
    );
  }

  return jsonOk(
    {
      success: true,
      status: 'ok',
      service: 'care-connect-ai-backend',
      timestamp: new Date().toISOString(),
      services,
    },
    200,
    req
  );
}
