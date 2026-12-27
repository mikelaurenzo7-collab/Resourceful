import { NextRequest, NextResponse } from 'next/server';
import { applyRateLimit } from '@/lib/rate-limit';
import { requireAppAuth } from '@/lib/app-api/http';
import { loadCaseFilingProof, loadOwnedReport } from '@/lib/app-api/load-case';
import { isAppealFiledWithProof } from '@/lib/app-api/filing-proof';
import { recordAppealOutcome } from '@/lib/outcomes/record-outcome';
import { apiLogger } from '@/lib/logger';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimited = await applyRateLimit(request, {
    prefix: 'app-v1-outcome',
    limit: 10,
    windowSeconds: 900,
  });
  if (rateLimited) return rateLimited;

  try {
    const { id: reportId } = await params;
    const authResult = await requireAppAuth(request);
    if ('response' in authResult) return authResult.response;

    const owned = await loadOwnedReport(authResult.auth, reportId);
    if ('status' in owned) {
      return NextResponse.json({ error: owned.error }, { status: owned.status });
    }

    const body = (await request.json().catch(() => null)) as {
      outcome?: unknown;
      new_assessed_value?: unknown;
      notes?: unknown;
    } | null;

    if (!body) {
      return NextResponse.json({ error: 'A valid JSON request body is required.' }, { status: 400 });
    }

    if (body.outcome !== 'didnt_file') {
      const proof = await loadCaseFilingProof(reportId);
      const filedWithProof = isAppealFiledWithProof({
        filingStatus: owned.report.filing_status,
        filedAt: owned.report.filed_at,
        filingMethod: owned.report.filing_method,
        confirmationNumber: proof.confirmationNumber,
        receiptStoragePath: proof.receiptStoragePath,
      });

      if (!filedWithProof) {
        return NextResponse.json(
          {
            error:
              'Record filing proof with a confirmation number or receipt before reporting an appeal outcome.',
          },
          { status: 409 }
        );
      }
    }

    const recorded = await recordAppealOutcome({
      reportId,
      outcome: body.outcome,
      newAssessedValue: body.new_assessed_value,
      notes: body.notes,
      reportedVia: 'app_api',
    });

    if (!recorded.ok) {
      return NextResponse.json({ error: recorded.error }, { status: recorded.status });
    }

    return NextResponse.json(recorded.body);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    apiLogger.error({ err: message }, '[api/app/v1/cases/[id]/outcome] Unhandled error');
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
