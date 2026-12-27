// ─── POST /api/reports/[id]/outcome ──────────────────────────────────────────
// Records the user's appeal outcome for the calibration feedback loop.
//
// Auth: either authenticated user who owns the report, OR a valid
// outcome_followup_token (for unauthenticated submission via email link).

import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { applyRateLimit } from '@/lib/rate-limit';
import { recordAppealOutcome } from '@/lib/outcomes/record-outcome';
import type { Report } from '@/types/database';

function tokensMatch(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

function normalizeEmail(value: string | null | undefined): string {
  return value?.trim().toLowerCase() ?? '';
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimitResponse = await applyRateLimit(req, {
    prefix: 'outcome-submit',
    limit: 10,
    windowSeconds: 900,
  });
  if (rateLimitResponse) return rateLimitResponse;

  const { id: reportId } = await params;

  if (!reportId) {
    return NextResponse.json({ error: 'Report ID required' }, { status: 400 });
  }

  const body = await req.json().catch(() => null) as {
    outcome?: unknown;
    new_assessed_value?: unknown;
    notes?: unknown;
    token?: unknown;
  } | null;

  if (!body) {
    return NextResponse.json({ error: 'A valid JSON request body is required.' }, { status: 400 });
  }

  const token = typeof body.token === 'string' ? body.token : null;

  const adminSupabase = createAdminClient();
  const { data: reportData, error: reportError } = await adminSupabase
    .from('reports')
    .select('id, user_id, client_email, outcome_followup_token, outcome_followup_sent_at')
    .eq('id', reportId)
    .single();

  if (reportError || !reportData) {
    return NextResponse.json({ error: 'Report not found' }, { status: 404 });
  }

  const report = reportData as Pick<
    Report,
    'id' | 'user_id' | 'client_email' | 'outcome_followup_token' | 'outcome_followup_sent_at'
  >;

  let authorized = false;
  let authorizationChannel: 'email_followup' | 'dashboard' = 'dashboard';

  if (token && report.outcome_followup_token && tokensMatch(token, report.outcome_followup_token)) {
    const TOKEN_EXPIRY_DAYS = 30;
    if (report.outcome_followup_sent_at) {
      const sentAt = new Date(report.outcome_followup_sent_at).getTime();
      const expiresAt = sentAt + TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
      if (Date.now() > expiresAt) {
        return NextResponse.json(
          { error: 'This link has expired. Please log in to report your outcome.' },
          { status: 401 }
        );
      }
    }
    authorized = true;
    authorizationChannel = 'email_followup';
  } else {
    const userSupabase = await createClient();
    const { data: { user } } = await userSupabase.auth.getUser();
    if (user) {
      const isOwner = report.user_id
        ? report.user_id === user.id
        : normalizeEmail(report.client_email) === normalizeEmail(user.email);
      if (isOwner) authorized = true;
    }
  }

  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const recorded = await recordAppealOutcome({
    reportId,
    outcome: body.outcome,
    newAssessedValue: body.new_assessed_value,
    notes: body.notes,
    reportedVia: authorizationChannel,
  });

  if (!recorded.ok) {
    return NextResponse.json({ error: recorded.error }, { status: recorded.status });
  }

  return NextResponse.json(recorded.body);
}
