import { NextRequest, NextResponse } from 'next/server';
import { applyRateLimit } from '@/lib/rate-limit';
import { requireAppAuth } from '@/lib/app-api/http';
import { listOwnedCases } from '@/lib/app-api/load-case';
import { apiLogger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  const rateLimited = await applyRateLimit(request, {
    prefix: 'app-v1-cases',
    limit: 60,
    windowSeconds: 900,
  });
  if (rateLimited) return rateLimited;

  try {
    const authResult = await requireAppAuth(request);
    if ('response' in authResult) return authResult.response;

    const cases = await listOwnedCases(authResult.auth);
    return NextResponse.json({ cases });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    apiLogger.error({ err: message }, '[api/app/v1/cases] Unhandled error');
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
