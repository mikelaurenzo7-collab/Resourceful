import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildCaseView } from '@/lib/cases';
import type { CaseCountyRuleInput, CaseReportInput, CaseViewInput } from '@/lib/cases';
import { resolveNextAction } from './next-action';

const NOW = new Date('2026-12-27T12:00:00Z');

function reportFixture(overrides: Partial<CaseReportInput> = {}): CaseReportInput {
  return {
    id: 'rpt_case_1',
    service_type: 'tax_appeal',
    property_address: '100 Main St',
    status: 'delivered',
    desired_outcome: null,
    pipeline_last_completed_stage: 'stage-8-delivery',
    pipeline_error_log: null,
    photos_skipped: true,
    created_at: '2026-12-01T00:00:00Z',
    pipeline_started_at: '2026-12-02T00:00:00Z',
    pipeline_completed_at: '2026-12-10T00:00:00Z',
    approved_at: '2026-12-11T00:00:00Z',
    delivered_at: '2026-12-12T00:00:00Z',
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

function countyFixture(overrides: Partial<CaseCountyRuleInput> = {}): CaseCountyRuleInput {
  return {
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
    ...overrides,
  };
}

function input(
  overrides: Omit<Partial<CaseViewInput>, 'report'> & { report?: Partial<CaseReportInput> } = {}
): CaseViewInput {
  const { report, ...rest } = overrides;
  return {
    report: reportFixture(report),
    countyRule: countyFixture(),
    ...rest,
  };
}

describe('customer next-action mapping', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('uses the shared case model for the same next action the web workspace shows', () => {
    const caseInput = input({ report: { status: 'intake', delivered_at: null } });
    expect(resolveNextAction(caseInput).code).toBe(buildCaseView(caseInput).nextAction.kind);
    expect(resolveNextAction(caseInput).code).toBe('complete_intake');
  });

  it('asks for photos while photo review is pending', () => {
    expect(resolveNextAction(input({ report: { status: 'photo_pending' } })).code).toBe('add_photos');
  });

  it('asks the owner to file after a delivered tax-appeal workfile', () => {
    expect(resolveNextAction(input()).code).toBe('file_appeal');
  });

  it('does not treat date and method as filed without confirmation or a receipt', () => {
    const action = resolveNextAction(
      input({
        report: {
          filing_status: 'filed',
          filed_at: '2026-07-01',
          filing_method: 'online',
        },
      })
    );

    expect(action.code).toBe('record_filing_proof');
    expect(action.description).toMatch(/confirmation number, receipt, or certified-mail tracking/i);
  });

  it('moves to hearing preparation once durable filing proof exists', () => {
    expect(
      resolveNextAction(
        input({
          report: {
            filing_status: 'filed',
            filed_at: '2026-07-01',
            filing_method: 'mail',
          },
          filingProof: { confirmationNumber: 'BR-1042' },
        })
      ).code
    ).toBe('prepare_for_hearing');
  });

  it('asks for the decision when a hearing is scheduled and proof is on record', () => {
    expect(
      resolveNextAction(
        input({
          report: {
            filing_status: 'hearing_scheduled',
            filed_at: '2026-07-01',
            filing_method: 'online',
          },
          filingProof: { receiptRecorded: true },
        })
      ).code
    ).toBe('record_decision');
  });

  it('fails closed to deadline verification when the county date is unknown', () => {
    expect(
      resolveNextAction(
        input({
          countyRule: countyFixture({
            next_appeal_deadline: null,
            appeal_window_end_month: null,
            appeal_window_end_day: null,
            appeal_deadline_rule: 'Contact the assessor for the current window',
          }),
        })
      ).code
    ).toBe('verify_deadline');
  });

  it('closes the loop after a final outcome', () => {
    expect(
      resolveNextAction(
        input({
          report: {
            filing_status: 'closed',
            appeal_outcome: 'won',
            filed_at: '2026-07-01',
            filing_method: 'online',
          },
          filingProof: { confirmationNumber: 'BR-1042' },
        })
      ).code
    ).toBe('none');
  });
});
