// ─── Customer request auth ───────────────────────────────────────────────────
// Accepts either the web cookie session or Authorization: Bearer <supabase
// access token>. Uses the anon key only — never the service-role key.

import { createClient as createSupabaseClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';

export type AppAuthMethod = 'cookie' | 'bearer';

export type AppSupabaseClient = SupabaseClient<Database>;

export interface AppAuthSuccess {
  ok: true;
  user: User;
  supabase: AppSupabaseClient;
  method: AppAuthMethod;
}

export interface AppAuthFailure {
  ok: false;
  status: 401;
  error: string;
}

export type AppAuthResult = AppAuthSuccess | AppAuthFailure;

const PARTNER_KEY_PREFIX = 'rfl_';

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (!header) return null;

  const match = /^Bearer\s+(\S+)\s*$/i.exec(header);
  const token = match?.[1]?.trim();
  return token ? token : null;
}

function supabaseConfig(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      'Supabase not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local'
    );
  }
  return { url, anonKey };
}

export function createBearerClient(accessToken: string): AppSupabaseClient {
  const { url, anonKey } = supabaseConfig();
  return createSupabaseClient<Database>(url, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export async function authenticateAppRequest(request: NextRequest): Promise<AppAuthResult> {
  const bearer = extractBearerToken(request);

  if (bearer) {
    if (bearer.startsWith(PARTNER_KEY_PREFIX)) {
      return {
        ok: false,
        status: 401,
        error: 'Partner API keys cannot authenticate the customer app. Use a Supabase access token.',
      };
    }

    const supabase = createBearerClient(bearer);
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(bearer);

    if (error || !user) {
      return {
        ok: false,
        status: 401,
        error: 'Authentication required',
      };
    }

    return { ok: true, user, supabase, method: 'bearer' };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      ok: false,
      status: 401,
      error: 'Authentication required',
    };
  }

  return { ok: true, user, supabase, method: 'cookie' };
}
