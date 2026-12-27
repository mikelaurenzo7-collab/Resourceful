import { buildCaseView, buildEvidenceGaps, type CaseView } from '@/lib/cases';
import type { EvidenceGap } from '@/lib/cases/evidence-gaps';
import { evaluateJourneyC, type JourneyCState } from '@/lib/jurisdiction/journey-c';

export const JOURNEY_C_PREVIEW_STATES = [
  'closed-window',
  'entity-owner',
  'rejected-filing',
] as const;

export type JourneyCPreviewStateId = (typeof JOURNEY_C_PREVIEW_STATES)[number];

export interface JourneyCPreviewCase {
  id: JourneyCPreviewStateId;
  propertyAddress: string;
  city: string;
  state: string;
  township: string;
  headline: string;
  checkoutClosed: true;
  view: CaseView;
  gaps: EvidenceGap[];
  journey: JourneyCState;
}

function cookCountyRule() {
  return {
    next_appeal_deadline: null,
    appeal_deadline_rule: 'Township-specific Cook County window',
    appeal_window_end_month: null,
    appeal_window_end_day: null,
    current_tax_year: 2026,
    county_fips: '17031',
    hearing_typically_required: true,
    appeal_board_name: 'Cook County Board of Review',
    appeal_form_name: '2026 Real Estate Assessed Valuation Complaint',
    authorized_rep_allowed: false,
  };
}

function previewReport(overrides: {
  id: string;
  address: string;
  status: 'intake' | 'delivered';
  filing_status: string;
  filed_at?: string | null;
  filing_method?: string | null;
}) {
  const delivered = overrides.status === 'delivered';
  return {
    id: overrides.id,
    service_type: 'tax_appeal' as const,
    property_address: overrides.address,
    status: overrides.status,
    desired_outcome: 'The assessment is higher than nearby sales.',
    pipeline_last_completed_stage: delivered ? 'stage-8-delivery' : null,
    pipeline_error_log: null,
    photos_skipped: false,
    created_at: '2026-12-02T15:00:00Z',
    pipeline_started_at: delivered ? '2026-12-02T16:00:00Z' : null,
    pipeline_completed_at: delivered ? '2026-12-04T18:00:00Z' : null,
    approved_at: delivered ? '2026-12-05T14:00:00Z' : null,
    delivered_at: delivered ? '2026-12-05T16:30:00Z' : null,
    filing_status: overrides.filing_status,
    filed_at: overrides.filed_at ?? null,
    filing_method: overrides.filing_method ?? null,
    appeal_outcome: null,
    outcome_reported_at: null,
    actual_savings_cents: null,
    review_tier: 'guided_filing' as const,
  };
}

export function isJourneyCPreviewStateId(value: string): value is JourneyCPreviewStateId {
  return (JOURNEY_C_PREVIEW_STATES as readonly string[]).includes(value);
}

export function buildJourneyCPreviewCase(id: JourneyCPreviewStateId): JourneyCPreviewCase {
  switch (id) {
    case 'closed-window': {
      const jurisdiction = {
        countyFips: '17031',
        countyName: 'Cook',
        township: 'Bloom',
        forumId: 'cook_assessor_smartfile' as const,
        ownershipKind: 'individual' as const,
        sourceVerified: false,
        assignedOperator: null,
      };
      const view = buildCaseView({
        report: previewReport({
          id: 'preview-journey-c-closed-window',
          address: '412 Burnham Avenue',
          status: 'intake',
          filing_status: 'not_started',
        }),
        countyRule: cookCountyRule(),
        jurisdiction,
      });
      return {
        id,
        propertyAddress: '412 Burnham Avenue',
        city: 'Calumet City',
        state: 'IL',
        township: 'Bloom',
        headline: 'Closed township window',
        checkoutClosed: true,
        view,
        gaps: buildEvidenceGaps({
          caseView: view,
          photosSkipped: false,
          photoCount: 4,
          hasTaxBill: true,
          requiredDocuments: ['SmartFile complaint'],
        }),
        journey: evaluateJourneyC(jurisdiction),
      };
    }
    case 'entity-owner': {
      const jurisdiction = {
        countyFips: '17031',
        countyName: 'Cook',
        township: 'Lake',
        forumId: 'cook_board_individual_owner' as const,
        ownershipKind: 'entity' as const,
        sourceVerified: false,
        assignedOperator: null,
      };
      const view = buildCaseView({
        report: previewReport({
          id: 'preview-journey-c-entity-owner',
          address: '200 West Madison Street',
          status: 'intake',
          filing_status: 'not_started',
        }),
        countyRule: cookCountyRule(),
        jurisdiction,
      });
      return {
        id,
        propertyAddress: '200 West Madison Street',
        city: 'Chicago',
        state: 'IL',
        township: 'Lake',
        headline: 'Entity owner at the Board of Review',
        checkoutClosed: true,
        view,
        gaps: buildEvidenceGaps({
          caseView: view,
          photosSkipped: false,
          photoCount: 3,
          hasTaxBill: true,
          requiredDocuments: ['Board complaint'],
        }),
        journey: evaluateJourneyC(jurisdiction),
      };
    }
    case 'rejected-filing': {
      const jurisdiction = {
        countyFips: '17031',
        countyName: 'Cook',
        township: 'Lake',
        forumId: 'cook_board_individual_owner' as const,
        ownershipKind: 'individual' as const,
        sourceVerified: false,
        assignedOperator: null,
      };
      const view = buildCaseView({
        report: previewReport({
          id: 'preview-journey-c-rejected-filing',
          address: '88 West Schiller Street',
          status: 'delivered',
          filing_status: 'rejected',
          filed_at: '2026-12-18',
          filing_method: 'online',
        }),
        countyRule: cookCountyRule(),
        filingProof: {
          uploadRecorded: true,
          receiptUrl: 'preview/rejected-upload.jpg',
        },
        jurisdiction,
      });
      return {
        id,
        propertyAddress: '88 West Schiller Street',
        city: 'Chicago',
        state: 'IL',
        township: 'Lake',
        headline: 'Rejected filing needing correction',
        checkoutClosed: true,
        view,
        gaps: buildEvidenceGaps({
          caseView: view,
          photosSkipped: false,
          photoCount: 5,
          hasTaxBill: true,
          requiredDocuments: ['Corrected complaint'],
        }),
        journey: evaluateJourneyC({
          ...jurisdiction,
          filingStatus: 'rejected',
          uploadRecorded: true,
        }),
      };
    }
    default: {
      const exhaustive: never = id;
      return exhaustive;
    }
  }
}
