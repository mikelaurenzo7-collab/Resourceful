import { NextRequest, NextResponse } from 'next/server';
import { applyRateLimit } from '@/lib/rate-limit';
import { requireAppAuth } from '@/lib/app-api/http';
import { apiLogger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const rateLimited = await applyRateLimit(request, {
    prefix: 'app-v1-session',
    limit: 60,
    windowSeconds: 900,
  });
  if (rateLimited) return rateLimited;

  try {
    const authResult = await requireAppAuth(request);
    if ('response' in authResult) return authResult.response;

    const { user, method } = authResult.auth;
    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email ?? null,
      },
      auth: { method },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    apiLogger.error({ err: message }, '[api/app/v1/session] Unhandled error');
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
