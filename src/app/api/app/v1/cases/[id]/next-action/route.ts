import { NextRequest, NextResponse } from 'next/server';
import { applyRateLimit } from '@/lib/rate-limit';
import { requireAppAuth } from '@/lib/app-api/http';
import { loadOwnedCaseDetail } from '@/lib/app-api/load-case';
import { apiLogger } from '@/lib/logger';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimited = await applyRateLimit(request, {
    prefix: 'app-v1-next-action',
    limit: 60,
    windowSeconds: 900,
  });
  if (rateLimited) return rateLimited;

  try {
    const { id } = await params;
    const authResult = await requireAppAuth(request);
    if ('response' in authResult) return authResult.response;

    const loaded = await loadOwnedCaseDetail(authResult.auth, id);
    if ('status' in loaded) {
      return NextResponse.json({ error: loaded.error }, { status: loaded.status });
    }

    return NextResponse.json({
      case_id: loaded.detail.id,
      next_action: loaded.detail.next_action,
      deadline: loaded.detail.deadline,
      filed_with_proof: loaded.detail.filed_with_proof,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    apiLogger.error({ err: message }, '[api/app/v1/cases/[id]/next-action] Unhandled error');
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
