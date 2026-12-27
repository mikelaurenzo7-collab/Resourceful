import type { DeadlineInfo } from '@/lib/utils/deadline-calculator';
import type { VerificationTask } from '@/lib/jurisdiction/verification-task';
import type { OwnershipKind } from '@/lib/jurisdiction/journey-c';
import type { CookForumId } from '@/lib/jurisdiction/cook-county-forums';
import type {
  CountyRule,
  FormSubmission,
  Report,
  ReportStatus,
  ServiceType,
} from '@/types/database';

/** Unsigned AI work is always labeled as an analysis, never as a certified appraisal. */
export const CASE_WORKFILE_LABEL = 'AI-assisted valuation analysis' as const;

export const CASE_TIMELINE_STEP_IDS = [
  'intake',
  'payment',
  'evidence',
  'photos',
  'analysis',
  'quality_review',
  'delivery',
  'filing_packet',
  'filing',
  'hearing',
  'decision',
] as const;

export type CaseTimelineStepId = (typeof CASE_TIMELINE_STEP_IDS)[number];

export type CaseTimelineStepStatus =
  | 'complete'
  | 'current'
  | 'upcoming'
  | 'blocked'
  | 'skipped';

export interface CaseTimelineStep {
  id: CaseTimelineStepId;
  title: string;
  description: string;
  status: CaseTimelineStepStatus;
  occurredAt: string | null;
}

export const CASE_NEXT_ACTION_KINDS = [
  'complete_intake',
  'add_photos',
  'add_evidence',
  'wait_for_analysis',
  'wait_for_review',
  'wait_for_support',
  'review_analysis',
  'verify_deadline',
  'window_closed',
  'counsel_review',
  'verify_authority',
  'correct_filing',
  'file_appeal',
  'record_filing_proof',
  'prepare_for_hearing',
  'record_decision',
  'none',
] as const;

export type CaseNextActionKind = (typeof CASE_NEXT_ACTION_KINDS)[number];

export interface CaseNextAction {
  kind: CaseNextActionKind;
  title: string;
  description: string;
  href: string | null;
  blocking: boolean;
}

export type CaseFilingProofState =
  | 'not_applicable'
  | 'not_started'
  | 'packet_ready'
  | 'authorization_required'
  | 'claimed_without_proof'
  | 'proof_recorded'
  | 'rejected'
  | 'hearing'
  | 'decided';

export type CaseDeadlineConfidence = 'high' | 'medium' | 'low' | 'unknown';

export interface CaseDeadline {
  date: string | null;
  daysRemaining: number | null;
  confidence: CaseDeadlineConfidence;
  source: DeadlineInfo['source'];
  urgencyLevel: DeadlineInfo['urgencyLevel'];
  displayText: string;
  requiresVerification: boolean;
}

export interface CaseFilingView {
  status: string;
  claimedFiled: boolean;
  provenFiled: boolean;
  proofState: CaseFilingProofState;
  filedAt: string | null;
  filingMethod: string | null;
  confirmationNumber: string | null;
  trackingNumber: string | null;
  receiptRecorded: boolean;
  uploadRecorded: boolean;
  accepted: boolean;
}

export interface CaseOutcomeView {
  appealOutcome: string | null;
  reportedAt: string | null;
  savingsCents: number | null;
}

export interface CaseView {
  reportId: string;
  serviceType: ServiceType;
  propertyAddress: string;
  reportStatus: ReportStatus;
  pipelineStageIndex: number;
  workfileLabel: typeof CASE_WORKFILE_LABEL;
  timeline: CaseTimelineStep[];
  nextAction: CaseNextAction;
  deadline: CaseDeadline | null;
  filing: CaseFilingView;
  outcome: CaseOutcomeView;
  verificationTasks: VerificationTask[];
}

export type CaseReportInput = Pick<
  Report,
  | 'id'
  | 'service_type'
  | 'property_address'
  | 'status'
  | 'desired_outcome'
  | 'pipeline_last_completed_stage'
  | 'pipeline_error_log'
  | 'photos_skipped'
  | 'created_at'
  | 'pipeline_started_at'
  | 'pipeline_completed_at'
  | 'approved_at'
  | 'delivered_at'
  | 'filing_status'
  | 'filed_at'
  | 'filing_method'
  | 'appeal_outcome'
  | 'outcome_reported_at'
  | 'actual_savings_cents'
  | 'review_tier'
>;

export type CaseCountyRuleInput = Pick<
  CountyRule,
  | 'next_appeal_deadline'
  | 'appeal_deadline_rule'
  | 'appeal_window_end_month'
  | 'appeal_window_end_day'
  | 'current_tax_year'
  | 'county_fips'
  | 'hearing_typically_required'
  | 'appeal_board_name'
  | 'appeal_form_name'
  | 'authorized_rep_allowed'
>;

export interface CaseFilingProofInput {
  confirmationNumber?: string | null;
  trackingNumber?: string | null;
  receiptRecorded?: boolean | null;
  receiptUrl?: string | null;
  uploadRecorded?: boolean | null;
}

export type CaseFormSubmissionInput = Pick<
  FormSubmission,
  'confirmation_number' | 'submitted_at' | 'submission_status'
>;

export interface CaseJurisdictionContext {
  countyFips?: string | null;
  countyName?: string | null;
  township?: string | null;
  forumId?: CookForumId | null;
  ownershipKind?: OwnershipKind | null;
  assignedOperator?: string | null;
  sourceVerified?: boolean;
}

export interface CaseViewInput {
  report: CaseReportInput;
  countyRule?: CaseCountyRuleInput | null;
  filingProof?: CaseFilingProofInput | null;
  formSubmission?: CaseFormSubmissionInput | null;
  jurisdiction?: CaseJurisdictionContext | null;
}
