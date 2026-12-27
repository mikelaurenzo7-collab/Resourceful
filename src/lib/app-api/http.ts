import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { authenticateAppRequest, type AppAuthSuccess } from '@/lib/supabase/request-auth';

export function unauthorized(error = 'Authentication required') {
  return NextResponse.json({ error }, { status: 401 });
}

export async function requireAppAuth(
  request: NextRequest
): Promise<{ auth: AppAuthSuccess } | { response: NextResponse }> {
  const result = await authenticateAppRequest(request);
  if (!result.ok) {
    return { response: unauthorized(result.error) };
  }
  return { auth: result };
}
