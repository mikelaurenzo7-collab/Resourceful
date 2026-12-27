// ─── Photo Upload API ───────────────────────────────────────────────────────
// POST: Accept multipart form data, upload to Supabase Storage, create photos
// row, return photo record. Requires authenticated user who owns the report.

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getReportById } from '@/lib/repository/reports';
import { applyRateLimit } from '@/lib/rate-limit';
import { uploadReportPhoto } from '@/lib/photos/report-photo-upload';
import { apiLogger } from '@/lib/logger';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const rateLimited = await applyRateLimit(request, { prefix: 'photo-upload', limit: 60, windowSeconds: 900 });
    if (rateLimited) return rateLimited;

    const { id: reportId } = await params;

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const report = await getReportById(reportId);

    if (!report) {
      return NextResponse.json(
        { error: 'Report not found' },
        { status: 404 }
      );
    }

    const isOwner = report.user_id
      ? report.user_id === user.id
      : report.client_email === user.email;

    if (!isOwner) {
      return NextResponse.json(
        { error: 'Not authorized to upload photos to this report' },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const photoType = formData.get('photo_type') as string | null;
    const sortOrder = formData.get('sort_order') as string | null;
    const caption = formData.get('caption') as string | null;

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    const uploaded = await uploadReportPhoto({
      reportId,
      file,
      photoType,
      sortOrder,
      caption,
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
    apiLogger.error({ err: message }, 'Unhandled error');
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
