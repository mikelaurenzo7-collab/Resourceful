import type { CountyRule, FormSubmission, Report } from '@/types/database';
import type {
  CaseCountyRuleInput,
  CaseFilingProofInput,
  CaseFormSubmissionInput,
  CaseReportInput,
} from './types';

export const CASE_REPORT_SELECT =
  'id, service_type, property_address, status, desired_outcome, pipeline_last_completed_stage, ' +
  'pipeline_error_log, photos_skipped, created_at, pipeline_started_at, pipeline_completed_at, ' +
  'approved_at, delivered_at, filing_status, filed_at, filing_method, appeal_outcome, ' +
  'outcome_reported_at, actual_savings_cents, review_tier';

export const CASE_COUNTY_RULE_SELECT =
  'next_appeal_deadline, appeal_deadline_rule, appeal_window_end_month, appeal_window_end_day, ' +
  'county_fips, current_tax_year, hearing_typically_required, appeal_board_name, appeal_form_name, authorized_rep_allowed';

export function toCaseReportInput(
  report: Pick<Report, keyof CaseReportInput>
): CaseReportInput {
  return {
    id: report.id,
    service_type: report.service_type,
    property_address: report.property_address,
    status: report.status,
    desired_outcome: report.desired_outcome,
    pipeline_last_completed_stage: report.pipeline_last_completed_stage,
    pipeline_error_log: report.pipeline_error_log,
    photos_skipped: report.photos_skipped,
    created_at: report.created_at,
    pipeline_started_at: report.pipeline_started_at,
    pipeline_completed_at: report.pipeline_completed_at,
    approved_at: report.approved_at,
    delivered_at: report.delivered_at,
    filing_status: report.filing_status,
    filed_at: report.filed_at,
    filing_method: report.filing_method,
    appeal_outcome: report.appeal_outcome,
    outcome_reported_at: report.outcome_reported_at,
    actual_savings_cents: report.actual_savings_cents,
    review_tier: report.review_tier,
  };
}

export function toCaseCountyRuleInput(
  rule: Partial<CountyRule> | null | undefined
): CaseCountyRuleInput | null {
  if (!rule) return null;
  return {
    next_appeal_deadline: rule.next_appeal_deadline ?? null,
    appeal_deadline_rule: rule.appeal_deadline_rule ?? '',
    appeal_window_end_month: rule.appeal_window_end_month ?? null,
    appeal_window_end_day: rule.appeal_window_end_day ?? null,
    current_tax_year: rule.current_tax_year ?? null,
    county_fips: rule.county_fips ?? '',
    hearing_typically_required: rule.hearing_typically_required ?? true,
    appeal_board_name: rule.appeal_board_name ?? '',
    appeal_form_name: rule.appeal_form_name ?? null,
    authorized_rep_allowed: rule.authorized_rep_allowed ?? null,
  };
}

export function toCaseFormSubmissionInput(
  submission: Pick<FormSubmission, 'confirmation_number' | 'submitted_at' | 'submission_status'> | null | undefined
): CaseFormSubmissionInput | null {
  if (!submission) return null;
  return {
    confirmation_number: submission.confirmation_number,
    submitted_at: submission.submitted_at,
    submission_status: submission.submission_status,
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function nonemptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

const FILING_PROOF_NOTES_PREFIX = 'filing_proof:';

function proofFromAppNotes(notes: string | null | undefined): {
  confirmationNumber: string | null;
  receiptRecorded: boolean;
} {
  if (!notes || !notes.startsWith(FILING_PROOF_NOTES_PREFIX)) {
    return { confirmationNumber: null, receiptRecorded: false };
  }

  try {
    const parsed = JSON.parse(notes.slice(FILING_PROOF_NOTES_PREFIX.length)) as {
      confirmation_number?: unknown;
      receipt_storage_path?: unknown;
    };
    return {
      confirmationNumber: nonemptyString(parsed.confirmation_number),
      receiptRecorded: Boolean(nonemptyString(parsed.receipt_storage_path)),
    };
  } catch {
    return { confirmationNumber: null, receiptRecorded: false };
  }
}

/**
 * Read durable filing proof stored on a form_submissions row.
 * Confirmation lives on the row; tracking and receipt flags live in prefill_data
 * so the existing table can hold owner-recorded proof without a new API.
 */
export function filingProofFromFormSubmission(
  submission:
    | (Pick<FormSubmission, 'confirmation_number' | 'notes' | 'prefill_data' | 'submission_status'> & {
        prefill_data?: Record<string, unknown> | null;
      })
    | null
    | undefined
): CaseFilingProofInput | null {
  if (!submission) return null;

  const prefill = asRecord(submission.prefill_data);
  const trackingFromPrefill = nonemptyString(prefill?.tracking_number);
  const trackingFromNotes =
    typeof submission.notes === 'string' && submission.notes.startsWith('tracking:')
      ? nonemptyString(submission.notes.slice('tracking:'.length))
      : null;
  const appNotes = proofFromAppNotes(submission.notes);
  const uploadRecorded = appNotes.receiptRecorded;
  const receiptRecorded =
    prefill?.receipt_recorded === true ||
    submission.submission_status === 'confirmed';

  return {
    confirmationNumber: nonemptyString(submission.confirmation_number) ?? appNotes.confirmationNumber,
    trackingNumber: trackingFromPrefill ?? trackingFromNotes,
    receiptRecorded,
    uploadRecorded,
  };
}
