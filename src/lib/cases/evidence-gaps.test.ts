import { describe, expect, it } from 'vitest';
import { buildCaseView } from './case-view';
import { buildEvidenceGaps } from './evidence-gaps';
import type { CaseCountyRuleInput, CaseReportInput } from './types';

function reportFixture(overrides: Partial<CaseReportInput> = {}): CaseReportInput {
  return {
    id: 'rpt_case_1',
    service_type: 'tax_appeal',
    property_address: '100 Main St',
    status: 'photo_pending',
    desired_outcome: null,
    pipeline_last_completed_stage: 'stage-3-income',
    pipeline_error_log: null,
    photos_skipped: false,
    created_at: '2026-12-01T00:00:00Z',
    pipeline_started_at: '2026-12-02T00:00:00Z',
    pipeline_completed_at: null,
    approved_at: null,
    delivered_at: null,
    filing_status: 'not_started',
    filed_at: null,
    filing_method: null,
    appeal_outcome: null,
    outcome_reported_at: null,
    actual_savings_cents: null,
    review_tier: 'guided_filing',
    ...overrides,
  };
}

const countyRule: CaseCountyRuleInput = {
  next_appeal_deadline: '2027-03-31',
  appeal_deadline_rule: 'March 31 annually',
  appeal_window_end_month: 3,
  appeal_window_end_day: 31,
  current_tax_year: 2027,
  county_fips: '48453',
  hearing_typically_required: true,
  appeal_board_name: 'Board of Review',
  appeal_form_name: 'Appeal Form 12',
  authorized_rep_allowed: false,
};

describe('buildEvidenceGaps', () => {
  it('requires photos while photo review is pending', () => {
    const caseView = buildCaseView({ report: reportFixture(), countyRule });
    const gaps = buildEvidenceGaps({
      caseView,
      photosSkipped: false,
      photoCount: 0,
      hasTaxBill: true,
    });

    expect(gaps.some((gap) => gap.id === 'photos' && gap.severity === 'required')).toBe(true);
  });

  it('requires filing proof after a date and method are recorded', () => {
    const caseView = buildCaseView({
      report: reportFixture({
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'filed',
        filed_at: '2026-12-20',
        filing_method: 'online',
      }),
      countyRule,
    });
    const gaps = buildEvidenceGaps({
      caseView,
      photosSkipped: false,
      photoCount: 4,
      hasTaxBill: true,
    });

    expect(gaps.some((gap) => gap.id === 'filing-proof')).toBe(true);
    expect(gaps.find((gap) => gap.id === 'filing-proof')?.detail).toMatch(/do not equal a filed appeal/i);
  });
});
