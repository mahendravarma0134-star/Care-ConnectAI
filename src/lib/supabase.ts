import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { NextRequest } from 'next/server';
import { getEnv } from './env';

export function createSupabaseUserClient(accessToken?: string): SupabaseClient | null {
  const env = getEnv();
  if (!env.supabaseUrl || !env.supabaseAnonKey) return null;

  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: accessToken
      ? {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      : undefined,
  });
}

export function createSupabaseAdminClient(): SupabaseClient | null {
  const env = getEnv();
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) return null;

  return createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function getRequestAuth(req: NextRequest): Promise<{
  configured: boolean;
  user: User | null;
  accessToken: string | null;
  supabase: SupabaseClient | null;
  authError?: string;
}> {
  const env = getEnv();
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    return {
      configured: false,
      user: null,
      accessToken: null,
      supabase: null,
      authError: 'Supabase is not configured on the server.',
    };
  }

  const authHeader = req.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const accessToken = match?.[1]?.trim() || null;

  if (!accessToken) {
    return {
      configured: true,
      user: null,
      accessToken: null,
      supabase: createSupabaseUserClient(),
      authError: 'Authentication token is missing.',
    };
  }

  const supabase = createSupabaseUserClient(accessToken);
  if (!supabase) {
    return {
      configured: false,
      user: null,
      accessToken: null,
      supabase: null,
    };
  }

  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data?.user) {
    return {
      configured: true,
      user: null,
      accessToken: null,
      supabase: null,
      authError: error?.message || 'Invalid or expired authentication token.',
    };
  }

  return {
    configured: true,
    user: data.user,
    accessToken,
    supabase,
  };
}
