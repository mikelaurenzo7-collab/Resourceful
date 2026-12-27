import { NextRequest, NextResponse } from 'next/server';
import { applyRateLimit } from '@/lib/rate-limit';
import { requireAppAuth } from '@/lib/app-api/http';
import { loadCaseFilingProof, loadOwnedCaseDetail, loadOwnedReport } from '@/lib/app-api/load-case';
import {
  FILING_RECEIPT_CAPTION,
  isAppealFiledWithProof,
  serializeFilingProofNotes,
  validateAppFilingProof,
} from '@/lib/app-api/filing-proof';
import { uploadReportPhoto } from '@/lib/photos/report-photo-upload';
import { validateFilingUpdate } from '@/lib/outcomes/lifecycle';
import { createAdminClient } from '@/lib/supabase/admin';
import { apiLogger } from '@/lib/logger';
import type { ReportStatus, ServiceType } from '@/types/database';

async function parseFilingProofRequest(request: NextRequest): Promise<{
  filedAt: unknown;
  filingMethod: unknown;
  confirmationNumber: unknown;
  receipt: File | null;
}> {
  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData();
    const receiptValue = formData.get('receipt') ?? formData.get('file');
    return {
      filedAt: formData.get('filed_at'),
      filingMethod: formData.get('filing_method'),
      confirmationNumber: formData.get('confirmation_number'),
      receipt: receiptValue instanceof File ? receiptValue : null,
    };
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  return {
    filedAt: body?.filed_at,
    filingMethod: body?.filing_method,
    confirmationNumber: body?.confirmation_number,
    receipt: null,
  };
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimited = await applyRateLimit(request, {
    prefix: 'app-v1-filing-proof',
    limit: 20,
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

    const report = owned.report;
    const existingProof = await loadCaseFilingProof(reportId);
    if (
      isAppealFiledWithProof({
        filingStatus: report.filing_status,
        filedAt: report.filed_at,
        filingMethod: report.filing_method,
        confirmationNumber: existingProof.confirmationNumber,
        receiptStoragePath: existingProof.receiptStoragePath,
      })
    ) {
      return NextResponse.json(
        { error: 'Filing proof is already recorded for this case.' },
        { status: 409 }
      );
    }

    const parsedRequest = await parseFilingProofRequest(request);
    const proofValidation = validateAppFilingProof({
      filedAt: parsedRequest.filedAt,
      filingMethod: parsedRequest.filingMethod,
      confirmationNumber: parsedRequest.confirmationNumber,
      hasReceipt: Boolean(parsedRequest.receipt),
    });

    if (!proofValidation.valid || !proofValidation.filedAt || !proofValidation.filingMethod) {
      return NextResponse.json(
        { error: proofValidation.error ?? 'Invalid filing proof.' },
        { status: 400 }
      );
    }

    const lifecycleValidation = validateFilingUpdate({
      reportStatus: report.status as ReportStatus,
      serviceType: report.service_type as ServiceType,
      currentFilingStatus: report.filing_status,
      currentFiledAt: report.filed_at,
      currentFilingMethod: report.filing_method,
      currentOutcome: report.appeal_outcome,
      requestedFilingStatus: 'filed',
      requestedFiledAt: proofValidation.filedAt,
      requestedFilingMethod: proofValidation.filingMethod,
    });

    // Allow attaching durable proof to a case that was previously marked filed
    // with only a date and method.
    const attachingProofToIncompleteFiling =
      !lifecycleValidation.valid &&
      report.filing_status === 'filed' &&
      Boolean(report.filed_at) &&
      Boolean(report.filing_method);

    if (!lifecycleValidation.valid && !attachingProofToIncompleteFiling) {
      return NextResponse.json(
        { error: lifecycleValidation.error ?? 'Invalid filing progress update.' },
        { status: 409 }
      );
    }

    let receiptStoragePath = existingProof.receiptStoragePath;
    if (parsedRequest.receipt) {
      const uploaded = await uploadReportPhoto({
        reportId,
        file: parsedRequest.receipt,
        photoType: 'other',
        sortOrder: '0',
        caption: FILING_RECEIPT_CAPTION,
      });
      if (!uploaded.ok) {
        return NextResponse.json({ error: uploaded.error }, { status: uploaded.status });
      }
      receiptStoragePath = uploaded.photo.storage_path;
    }

    const confirmationNumber =
      proofValidation.confirmationNumber ?? existingProof.confirmationNumber;
    const admin = createAdminClient();

    const { error: reportUpdateError } = await admin
      .from('reports')
      .update({
        filing_status: 'filed',
        filed_at: proofValidation.filedAt,
        filing_method: proofValidation.filingMethod,
      })
      .eq('id', reportId);

    if (reportUpdateError) {
      apiLogger.error(
        { err: reportUpdateError.message, reportId },
        '[api/app/v1/filing-proof] Failed to update report'
      );
      return NextResponse.json({ error: 'Failed to record filing proof' }, { status: 500 });
    }

    const submissionPayload = {
      report_id: reportId,
      county_fips: report.county_fips ?? 'unresolved',
      submission_method: proofValidation.filingMethod,
      submission_status: 'submitted',
      submitted_at: new Date(proofValidation.filedAt).toISOString(),
      confirmation_number: confirmationNumber,
      notes: serializeFilingProofNotes({
        confirmationNumber,
        receiptStoragePath,
      }),
    };

    const { data: existingSubmission } = await admin
      .from('form_submissions')
      .select('id')
      .eq('report_id', reportId)
      .maybeSingle();

    const submissionWrite = existingSubmission
      ? await admin.from('form_submissions').update(submissionPayload).eq('report_id', reportId)
      : await admin.from('form_submissions').insert(submissionPayload);

    if (submissionWrite.error) {
      apiLogger.error(
        { err: submissionWrite.error.message, reportId },
        '[api/app/v1/filing-proof] Failed to persist confirmation'
      );
      return NextResponse.json({ error: 'Failed to record filing proof' }, { status: 500 });
    }

    apiLogger.info(
      {
        reportId,
        userId: authResult.auth.user.id,
        hasConfirmation: Boolean(confirmationNumber),
        hasReceipt: Boolean(receiptStoragePath),
      },
      '[api/app/v1/filing-proof] Durable filing proof recorded'
    );

    const loaded = await loadOwnedCaseDetail(authResult.auth, reportId);
    if ('status' in loaded) {
      return NextResponse.json({ success: true, filed_with_proof: true });
    }

    return NextResponse.json({
      success: true,
      filed_with_proof: loaded.detail.filed_with_proof,
      case: loaded.detail,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    apiLogger.error({ err: message }, '[api/app/v1/cases/[id]/filing-proof] Unhandled error');
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
