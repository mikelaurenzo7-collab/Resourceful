import { isFiledOrLater, isFilingStatus } from '@/lib/outcomes/lifecycle';
import type {
  CaseFilingProofInput,
  CaseFilingProofState,
  CaseFormSubmissionInput,
  CaseReportInput,
} from './types';

const PACKET_READY_STATUSES = new Set(['guided_ready', 'ready_to_file']);

function nonempty(value: string | null | undefined): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function resolveConfirmationNumber(input: {
  filingProof?: CaseFilingProofInput | null;
  formSubmission?: CaseFormSubmissionInput | null;
}): string | null {
  if (nonempty(input.filingProof?.confirmationNumber)) {
    return input.filingProof.confirmationNumber.trim();
  }
  if (nonempty(input.formSubmission?.confirmation_number)) {
    return input.formSubmission.confirmation_number.trim();
  }
  return null;
}

export function resolveTrackingNumber(
  filingProof?: CaseFilingProofInput | null
): string | null {
  return nonempty(filingProof?.trackingNumber) ? filingProof.trackingNumber.trim() : null;
}

export function hasReceiptRecorded(filingProof?: CaseFilingProofInput | null): boolean {
  return filingProof?.receiptRecorded === true;
}

export function hasUploadRecorded(filingProof?: CaseFilingProofInput | null): boolean {
  return filingProof?.uploadRecorded === true || nonempty(filingProof?.receiptUrl);
}

export function isRejectedFilingStatus(status: string | null | undefined): boolean {
  return normalizeFilingStatus(status) === 'rejected';
}

/**
 * Acceptance requires durable authority proof. An upload alone is never enough.
 */
export function hasFilingAcceptance(input: {
  filingProof?: CaseFilingProofInput | null;
  formSubmission?: CaseFormSubmissionInput | null;
  filingStatus?: string | null;
}): boolean {
  if (isRejectedFilingStatus(input.filingStatus)) return false;
  if (input.formSubmission?.submission_status === 'accepted') return true;
  return Boolean(
    resolveConfirmationNumber(input) ||
      resolveTrackingNumber(input.filingProof)
  );
}

/**
 * Durable filing proof is a confirmation number, certified-mail tracking event,
 * or recorded receipt. A filing date and method alone are not enough.
 */
export function hasDurableFilingProof(input: {
  filingProof?: CaseFilingProofInput | null;
  formSubmission?: CaseFormSubmissionInput | null;
}): boolean {
  return Boolean(
    resolveConfirmationNumber(input) ||
      resolveTrackingNumber(input.filingProof) ||
      hasReceiptRecorded(input.filingProof)
  );
}

export function normalizeFilingStatus(status: string | null | undefined): string {
  if (!status) return 'not_started';
  return status;
}

export function isPacketReadyStatus(status: string | null | undefined): boolean {
  return PACKET_READY_STATUSES.has(normalizeFilingStatus(status));
}

export function isAuthorizationRequiredStatus(status: string | null | undefined): boolean {
  return normalizeFilingStatus(status) === 'authorization_required';
}

export function hasClaimedFiling(report: Pick<CaseReportInput, 'filing_status' | 'filed_at' | 'filing_method'>): boolean {
  if (isFiledOrLater(report.filing_status)) return true;
  return Boolean(report.filed_at && report.filing_method);
}

export function resolveFilingProofState(input: {
  serviceType: CaseReportInput['service_type'];
  report: Pick<CaseReportInput, 'filing_status' | 'filed_at' | 'filing_method' | 'appeal_outcome'>;
  provenFiled: boolean;
}): CaseFilingProofState {
  if (input.serviceType !== 'tax_appeal') return 'not_applicable';

  const status = normalizeFilingStatus(input.report.filing_status);
  const outcome = input.report.appeal_outcome;
  if (isRejectedFilingStatus(status)) return 'rejected';
  if (outcome && outcome !== 'pending') return 'decided';
  if (status === 'closed') return 'decided';
  if (status === 'hearing_scheduled' || status === 'decision_pending') {
    return input.provenFiled ? 'hearing' : 'claimed_without_proof';
  }
  if (input.provenFiled) return 'proof_recorded';
  if (hasClaimedFiling(input.report) || status === 'filed') return 'claimed_without_proof';
  if (isAuthorizationRequiredStatus(status)) return 'authorization_required';
  if (isPacketReadyStatus(status)) return 'packet_ready';
  if (isFilingStatus(status) || status === 'not_started') return 'not_started';
  return 'not_started';
}
