// ─── Customer next-action mapping ────────────────────────────────────────────
// Maps existing reports + filing status into one next action for web and iOS.
// When src/lib/cases/ lands, swap mapReportToNextAction for that shared model.

import { getCustomerStatusMessage, isEvidenceInsufficient } from '@/lib/dashboard/report-status';
import { isFiledOrLater, isFinalAppealOutcome } from '@/lib/outcomes/lifecycle';
import type { ReportStatus, ServiceType } from '@/types/database';
import { isAppealFiledWithProof, type FilingProofRecord } from './filing-proof';

export const NEXT_ACTION_CODES = [
  'complete_intake',
  'wait_for_analysis',
  'add_evidence',
  'wait_for_review',
  'review_workfile',
  'file_appeal',
  'record_filing_proof',
  'prepare_hearing',
  'record_outcome',
  'wait_for_decision',
  'case_complete',
  'wait_for_revision',
  'contact_support',
] as const;

export type NextActionCode = (typeof NEXT_ACTION_CODES)[number];

export interface CaseNextAction {
  code: NextActionCode;
  title: string;
  description: string;
}

export interface NextActionInput {
  status: ReportStatus;
  serviceType: ServiceType;
  filingStatus: string | null;
  filedAt: string | null;
  filingMethod: string | null;
  appealOutcome: string | null;
  photosSkipped: boolean;
  photoCount: number;
  pipelineErrorLog: Record<string, unknown> | null;
  filingProof: FilingProofRecord;
}

function action(code: NextActionCode, title: string, description: string): CaseNextAction {
  return { code, title, description };
}

function deliveredTaxAppealAction(input: NextActionInput): CaseNextAction {
  if (isFinalAppealOutcome(input.appealOutcome) || input.filingStatus === 'closed') {
    return action(
      'case_complete',
      'Case complete',
      'The appeal decision is recorded. Review the outcome and keep the source documents with the case file.'
    );
  }

  if (input.appealOutcome === 'pending' || input.filingStatus === 'decision_pending') {
    return action(
      'wait_for_decision',
      'Wait for the decision',
      'The appeal is pending. Record the written decision when the board issues it.'
    );
  }

  if (isAppealFiledWithProof(input.filingProof)) {
    if (input.filingStatus === 'hearing_scheduled') {
      return action(
        'prepare_hearing',
        'Prepare for the hearing',
        'Filing proof is on record. Assemble the workfile, photos, and requested value before the hearing.'
      );
    }

    return action(
      'record_outcome',
      'Record the outcome',
      'Filing proof is on record. After the hearing or decision, record the result and any granted value.'
    );
  }

  if (isFiledOrLater(input.filingStatus) || input.filedAt || input.filingMethod) {
    return action(
      'record_filing_proof',
      'Record filing proof',
      'Date and method alone do not mark this appeal filed. Add a confirmation number or a receipt photo.'
    );
  }

  return action(
    'file_appeal',
    'File the appeal',
    'The workfile is ready. File in your own name, then record confirmation or a receipt.'
  );
}

export function mapReportToNextAction(input: NextActionInput): CaseNextAction {
  switch (input.status) {
    case 'intake':
      return action(
        'complete_intake',
        'Finish intake',
        'Complete checkout so Resourceful can start the property analysis.'
      );
    case 'paid':
    case 'data_pull':
    case 'photo_pending':
    case 'processing': {
      if (!input.photosSkipped && input.photoCount === 0) {
        return action(
          'add_evidence',
          'Add property photos',
          'Upload photos of the property so the analysis can use owner-provided condition evidence.'
        );
      }
      const status = getCustomerStatusMessage(input.status, input.pipelineErrorLog);
      return action('wait_for_analysis', status.title, status.description);
    }
    case 'pending_approval':
    case 'approved':
    case 'delivering': {
      const status = getCustomerStatusMessage(input.status, input.pipelineErrorLog);
      return action('wait_for_review', status.title, status.description);
    }
    case 'delivered':
      if (input.serviceType === 'tax_appeal') {
        return deliveredTaxAppealAction(input);
      }
      return action(
        'review_workfile',
        'Review the workfile',
        'The analysis is ready. Review the evidence, valuation, and recommended next steps.'
      );
    case 'rejected':
      return action(
        'wait_for_revision',
        'Workfile in revision',
        'Quality review asked for corrections. The revised package will return to the case file.'
      );
    case 'failed':
      if (isEvidenceInsufficient(input.pipelineErrorLog)) {
        return action(
          'add_evidence',
          'Add missing evidence',
          'The available records did not support a defensible conclusion. Add a tax bill, photos, or other requested documents.'
        );
      }
      return action(
        'contact_support',
        'Processing issue',
        'A technical issue interrupted the analysis. The team has been notified and will review the case.'
      );
    default: {
      const exhaustive: never = input.status;
      return exhaustive;
    }
  }
}

/**
 * Resolve the customer next action from reports and filing status.
 * Replace this function with `src/lib/cases` mapping when that module lands.
 */
export function resolveNextAction(input: NextActionInput): CaseNextAction {
  return mapReportToNextAction(input);
}
