import {
  buildCaseView,
  buildEvidenceGaps,
  type CaseView,
} from '@/lib/cases';
import type { EvidenceGap } from '@/lib/cases/evidence-gaps';

export const DESIGN_PREVIEW_CASE_ID = 'preview-travis-main';

export interface DesignPreviewCase {
  id: string;
  propertyAddress: string;
  city: string;
  state: string;
  serviceLabel: string;
  workfileLabel: string;
  assessedValue: number;
  concludedValue: number;
  potentialSavings: number;
  photoCount: number;
  hasTaxBill: boolean;
  photosSkipped: boolean;
  filingStatus: string;
  status: string;
  view: CaseView;
  gaps: EvidenceGap[];
}

export function buildDesignPreviewCase(): DesignPreviewCase {
  const view = buildCaseView({
    report: {
      id: DESIGN_PREVIEW_CASE_ID,
      service_type: 'tax_appeal',
      property_address: '1842 Willow Creek Drive',
      status: 'delivered',
      desired_outcome: 'The 2026 assessment rose faster than nearby sales.',
      pipeline_last_completed_stage: 'stage-8-delivery',
      pipeline_error_log: null,
      photos_skipped: false,
      created_at: '2026-12-02T15:00:00Z',
      pipeline_started_at: '2026-12-02T16:00:00Z',
      pipeline_completed_at: '2026-12-04T18:00:00Z',
      approved_at: '2026-12-05T14:00:00Z',
      delivered_at: '2026-12-05T16:30:00Z',
      filing_status: 'ready_to_file',
      filed_at: null,
      filing_method: null,
      appeal_outcome: null,
      outcome_reported_at: null,
      actual_savings_cents: null,
      review_tier: 'expert_reviewed',
    },
    countyRule: {
      next_appeal_deadline: '2027-05-15',
      appeal_deadline_rule: 'May 15 or 30 days after the notice, whichever is later',
      appeal_window_end_month: 5,
      appeal_window_end_day: 15,
      current_tax_year: 2026,
      county_fips: '48453',
      hearing_typically_required: true,
      appeal_board_name: 'Travis County Appraisal Review Board',
      appeal_form_name: 'Notice of Protest',
      authorized_rep_allowed: false,
    },
  });

  const gaps = buildEvidenceGaps({
    caseView: view,
    photosSkipped: false,
    photoCount: 6,
    hasTaxBill: true,
    requiredDocuments: ['Notice of Protest', 'Evidence packet'],
  });

  return {
    id: DESIGN_PREVIEW_CASE_ID,
    propertyAddress: '1842 Willow Creek Drive',
    city: 'Austin',
    state: 'TX',
    serviceLabel: 'Tax appeal · Expert Review',
    workfileLabel: view.workfileLabel,
    assessedValue: 612000,
    concludedValue: 548000,
    potentialSavings: 1840,
    photoCount: 6,
    hasTaxBill: true,
    photosSkipped: false,
    filingStatus: 'ready_to_file',
    status: 'delivered',
    view,
    gaps,
  };
}
