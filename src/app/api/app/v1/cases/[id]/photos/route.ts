import { NextRequest, NextResponse } from 'next/server';
import { applyRateLimit } from '@/lib/rate-limit';
import { requireAppAuth } from '@/lib/app-api/http';
import { loadOwnedReport } from '@/lib/app-api/load-case';
import { uploadReportPhoto } from '@/lib/photos/report-photo-upload';
import { apiLogger } from '@/lib/logger';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const rateLimited = await applyRateLimit(request, {
      prefix: 'app-v1-photo-upload',
      limit: 60,
      windowSeconds: 900,
    });
    if (rateLimited) return rateLimited;

    const { id: reportId } = await params;
    const authResult = await requireAppAuth(request);
    if ('response' in authResult) return authResult.response;

    const owned = await loadOwnedReport(authResult.auth, reportId);
    if ('status' in owned) {
      return NextResponse.json({ error: owned.error }, { status: owned.status });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const uploaded = await uploadReportPhoto({
      reportId,
      file,
      photoType: formData.get('photo_type') as string | null,
      sortOrder: formData.get('sort_order') as string | null,
      caption: formData.get('caption') as string | null,
    });

    if (!uploaded.ok) {
      return NextResponse.json(
        uploaded.details
          ? { error: uploaded.error, details: uploaded.details }
          : { error: uploaded.error },
        { status: uploaded.status }
      );
    }

    return NextResponse.json({ photo: uploaded.photo }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    apiLogger.error({ err: message }, '[api/app/v1/cases/[id]/photos] Unhandled error');
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
