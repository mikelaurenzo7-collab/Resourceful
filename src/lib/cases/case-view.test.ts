import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildCaseView, happensNextLabel } from './case-view';
import { hasDurableFilingProof } from './filing-proof';
import { parsePipelineStageNumber } from './pipeline-stage';
import type { CaseCountyRuleInput, CaseReportInput, CaseViewInput } from './types';
import { CASE_WORKFILE_LABEL } from './types';

const NOW = new Date('2026-12-27T12:00:00Z');

function reportFixture(overrides: Partial<CaseReportInput> = {}): CaseReportInput {
  return {
    id: 'rpt_case_1',
    service_type: 'tax_appeal',
    property_address: '100 Main St',
    status: 'intake',
    desired_outcome: null,
    pipeline_last_completed_stage: null,
    pipeline_error_log: null,
    photos_skipped: false,
    created_at: '2026-12-01T00:00:00Z',
    pipeline_started_at: null,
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

function view(
  overrides: Omit<Partial<CaseViewInput>, 'report'> & { report?: Partial<CaseReportInput> } = {}
) {
  const { report, ...rest } = overrides;
  return buildCaseView({
    report: reportFixture(report),
    countyRule: countyFixture(),
    ...rest,
  });
}

function timelineStatus(caseView: ReturnType<typeof buildCaseView>, id: string) {
  return caseView.timeline.find((step) => step.id === id)?.status;
}

describe('parsePipelineStageNumber', () => {
  it('maps stored stage names to numeric pipeline indexes', () => {
    expect(parsePipelineStageNumber('stage-4-photos')).toBe(4);
    expect(parsePipelineStageNumber('stage-7-pdf')).toBe(7);
    expect(parsePipelineStageNumber(null)).toBeNull();
    expect(parsePipelineStageNumber('unknown-stage')).toBeNull();
  });
});

describe('durable filing proof', () => {
  it('does not treat a date and method as durable proof', () => {
    expect(hasDurableFilingProof({})).toBe(false);
    expect(
      hasDurableFilingProof({
        filingProof: { confirmationNumber: '  ', receiptRecorded: false },
      })
    ).toBe(false);
  });

  it('accepts a confirmation number, receipt, or tracking event', () => {
    expect(hasDurableFilingProof({ filingProof: { confirmationNumber: 'CN-19' } })).toBe(true);
    expect(hasDurableFilingProof({ filingProof: { receiptRecorded: true } })).toBe(true);
    expect(hasDurableFilingProof({ filingProof: { trackingNumber: '9400 1111' } })).toBe(true);
    expect(
      hasDurableFilingProof({
        formSubmission: {
          confirmation_number: 'PORTAL-22',
          submitted_at: '2026-12-20T00:00:00Z',
          submission_status: 'submitted',
        },
      })
    ).toBe(true);
  });
});

describe('case timeline mapping', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts an intake case at payment and labels the workfile as an analysis', () => {
    const caseView = view({ report: { status: 'intake' } });

    expect(caseView.workfileLabel).toBe(CASE_WORKFILE_LABEL);
    expect(timelineStatus(caseView, 'intake')).toBe('complete');
    expect(timelineStatus(caseView, 'payment')).toBe('current');
    expect(timelineStatus(caseView, 'filing')).toBe('upcoming');
    expect(caseView.timeline.find((step) => step.id === 'analysis')?.description).toContain(
      'not a certified appraisal'
    );
  });

  it('marks photo review as current while photos are pending', () => {
    const caseView = view({
      report: {
        status: 'photo_pending',
        pipeline_last_completed_stage: 'stage-3-income',
        pipeline_started_at: '2026-12-02T00:00:00Z',
      },
    });

    expect(timelineStatus(caseView, 'evidence')).toBe('complete');
    expect(timelineStatus(caseView, 'photos')).toBe('current');
    expect(caseView.pipelineStageIndex).toBe(2);
  });

  it('skips photos when the owner opted out', () => {
    const caseView = view({
      report: {
        status: 'processing',
        photos_skipped: true,
        pipeline_last_completed_stage: 'stage-4-photos',
      },
    });

    expect(timelineStatus(caseView, 'photos')).toBe('skipped');
    expect(timelineStatus(caseView, 'analysis')).toBe('current');
  });

  it('keeps quality review current after PDF assembly and before delivery', () => {
    const caseView = view({
      report: {
        status: 'pending_approval',
        pipeline_last_completed_stage: 'stage-7-pdf',
        pipeline_completed_at: '2026-12-10T00:00:00Z',
      },
    });

    expect(timelineStatus(caseView, 'analysis')).toBe('complete');
    expect(timelineStatus(caseView, 'quality_review')).toBe('current');
    expect(timelineStatus(caseView, 'delivery')).toBe('upcoming');
    expect(caseView.pipelineStageIndex).toBe(4);
  });

  it('does not mark a delivered appeal as filed when only a packet is ready', () => {
    const caseView = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'guided_ready',
      },
    });

    expect(timelineStatus(caseView, 'delivery')).toBe('complete');
    expect(timelineStatus(caseView, 'filing_packet')).toBe('complete');
    expect(timelineStatus(caseView, 'filing')).toBe('current');
    expect(caseView.filing.provenFiled).toBe(false);
    expect(caseView.timeline.find((step) => step.id === 'filing_packet')?.description).toMatch(
      /not filed/i
    );
  });

  it('does not treat a filing date and method as a completed filing', () => {
    const caseView = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'filed',
        filed_at: '2026-12-20',
        filing_method: 'online',
      },
    });

    expect(caseView.filing.claimedFiled).toBe(true);
    expect(caseView.filing.provenFiled).toBe(false);
    expect(caseView.filing.proofState).toBe('claimed_without_proof');
    expect(timelineStatus(caseView, 'filing')).toBe('current');
    expect(caseView.timeline.find((step) => step.id === 'filing')?.description).toMatch(
      /confirmation number or receipt/i
    );
  });

  it('marks filing complete only after confirmation or a receipt is recorded', () => {
    const caseView = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'filed',
        filed_at: '2026-12-20',
        filing_method: 'mail',
      },
      filingProof: { confirmationNumber: 'USPS-4411', receiptRecorded: true },
    });

    expect(caseView.filing.provenFiled).toBe(true);
    expect(timelineStatus(caseView, 'filing')).toBe('complete');
    expect(timelineStatus(caseView, 'hearing')).toBe('current');
  });

  it('omits filing steps for non-appeal assignments', () => {
    const caseView = view({
      report: {
        service_type: 'pre_purchase',
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
      },
    });

    expect(caseView.timeline.map((step) => step.id)).toEqual([
      'intake',
      'payment',
      'evidence',
      'photos',
      'analysis',
      'quality_review',
      'delivery',
    ]);
    expect(caseView.deadline).toBeNull();
    expect(caseView.filing.proofState).toBe('not_applicable');
  });

  it('blocks the evidence step when the pipeline fails for insufficient evidence', () => {
    const caseView = view({
      report: {
        status: 'failed',
        pipeline_error_log: {
          error: 'No evidence-backed valuation approach available',
        },
      },
    });

    expect(timelineStatus(caseView, 'evidence')).toBe('blocked');
  });
});

describe('case next-action mapping', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks the owner to finish intake before payment work begins', () => {
    expect(view({ report: { status: 'intake' } }).nextAction.kind).toBe('complete_intake');
  });

  it('asks for photos while photo review is pending', () => {
    expect(view({ report: { status: 'photo_pending' } }).nextAction.kind).toBe('add_photos');
  });

  it('asks for more evidence when the workfile cannot support a value', () => {
    const caseView = view({
      report: {
        status: 'failed',
        pipeline_error_log: { error: 'insufficient market evidence' },
      },
    });

    expect(caseView.nextAction.kind).toBe('add_evidence');
    expect(caseView.nextAction.blocking).toBe(true);
  });

  it('fails closed to deadline verification when county rules have no usable date', () => {
    const caseView = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'not_started',
      },
      countyRule: countyFixture({
        next_appeal_deadline: null,
        appeal_window_end_month: null,
        appeal_window_end_day: null,
        appeal_deadline_rule: 'Contact the assessor for the current window',
      }),
    });

    expect(caseView.deadline?.requiresVerification).toBe(true);
    expect(caseView.deadline?.confidence).toBe('low');
    expect(caseView.nextAction.kind).toBe('verify_deadline');
  });

  it('tells the owner to file after delivery and does not call a ready packet filed', () => {
    const delivered = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'not_started',
      },
    });
    expect(delivered.nextAction.kind).toBe('file_appeal');
    expect(delivered.nextAction.description).toMatch(/confirmation or a receipt/i);

    const packetReady = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'guided_ready',
      },
    });
    expect(packetReady.nextAction.kind).toBe('file_appeal');
    expect(packetReady.nextAction.description).toMatch(/packet marked ready is not filed/i);
    expect(happensNextLabel(packetReady.nextAction.kind)).toBe('Record confirmation or a receipt');
    expect(packetReady.filing.provenFiled).toBe(false);
  });

  it('requires confirmation or a receipt even when date and method are already stored', () => {
    const caseView = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'filed',
        filed_at: '2026-12-20',
        filing_method: 'email',
      },
    });

    expect(caseView.nextAction.kind).toBe('record_filing_proof');
    expect(caseView.nextAction.description).toMatch(/do not equal a filed appeal/i);
  });

  it('moves to hearing preparation after durable proof is recorded', () => {
    const caseView = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'filed',
        filed_at: '2026-12-20',
        filing_method: 'online',
      },
      formSubmission: {
        confirmation_number: 'WEB-9081',
        submitted_at: '2026-12-20T15:00:00Z',
        submission_status: 'submitted',
      },
    });

    expect(caseView.nextAction.kind).toBe('prepare_for_hearing');
    expect(caseView.filing.confirmationNumber).toBe('WEB-9081');
  });

  it('asks for the decision after a hearing is scheduled with proof on record', () => {
    const caseView = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'hearing_scheduled',
        filed_at: '2026-12-20',
        filing_method: 'in_person',
      },
      filingProof: { receiptRecorded: true },
    });

    expect(caseView.nextAction.kind).toBe('record_decision');
  });

  it('closes the case after a final outcome is recorded', () => {
    const caseView = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'closed',
        filed_at: '2026-12-20',
        filing_method: 'online',
        appeal_outcome: 'won',
        outcome_reported_at: '2027-01-15T00:00:00Z',
        actual_savings_cents: 42000,
      },
      filingProof: { confirmationNumber: 'WEB-9081' },
    });

    expect(caseView.nextAction.kind).toBe('none');
    expect(timelineStatus(caseView, 'decision')).toBe('complete');
    expect(caseView.outcome.savingsCents).toBe(42000);
  });

  it('asks non-appeal customers to review the analysis after delivery', () => {
    const caseView = view({
      report: {
        service_type: 'pre_listing',
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
      },
    });

    expect(caseView.nextAction.kind).toBe('review_analysis');
    expect(caseView.nextAction.description).toContain(CASE_WORKFILE_LABEL);
  });

  it('fails closed when representation authority is unverified', () => {
    const caseView = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'authorization_required',
        review_tier: 'full_representation',
      },
    });

    expect(caseView.nextAction.kind).toBe('verify_authority');
    expect(caseView.filing.proofState).toBe('authorization_required');
  });

  it('shows a rejected filing as rejected even when an upload is on file', () => {
    const caseView = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'rejected',
        filed_at: '2026-12-20',
        filing_method: 'online',
      },
      filingProof: { uploadRecorded: true, receiptUrl: 'rpt_1/other_00_receipt.jpg' },
    });

    expect(caseView.filing.proofState).toBe('rejected');
    expect(caseView.filing.accepted).toBe(false);
    expect(caseView.filing.provenFiled).toBe(false);
    expect(caseView.nextAction.kind).toBe('correct_filing');
    expect(caseView.nextAction.title).toMatch(/rejected/i);
    expect(caseView.timeline.find((step) => step.id === 'filing')?.description).toMatch(/not accepted/i);
    expect(caseView.verificationTasks.some((task) => task.topic === 'filing_correction')).toBe(true);
    expect(caseView.verificationTasks.every((task) => task.owner === null)).toBe(true);
  });

  it('does not treat an upload alone as filing acceptance', () => {
    const caseView = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'filed',
        filed_at: '2026-12-20',
        filing_method: 'online',
      },
      filingProof: { uploadRecorded: true, receiptUrl: 'rpt_1/other_00_receipt.jpg' },
    });

    expect(caseView.filing.accepted).toBe(false);
    expect(caseView.filing.uploadRecorded).toBe(true);
  });

  it('blocks a Cook County closed-window deadline promise', () => {
    const caseView = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'ready_to_file',
      },
      countyRule: countyFixture({ county_fips: '17031' }),
      jurisdiction: {
        countyFips: '17031',
        township: 'Bloom',
        forumId: 'cook_assessor_smartfile',
        ownershipKind: 'individual',
        sourceVerified: false,
      },
    });

    expect(caseView.deadline?.date).toBeNull();
    expect(caseView.deadline?.requiresVerification).toBe(true);
    expect(caseView.deadline?.displayText).toMatch(/will not promise a current filing deadline/i);
    expect(caseView.nextAction.kind).toBe('window_closed');
    expect(caseView.nextAction.title).toMatch(/window closed/i);
    expect(happensNextLabel(caseView.nextAction.kind)).toBe('No deadline promised');
    expect(caseView.nextAction.description).not.toMatch(/confirm the current county deadline/i);
    expect(caseView.verificationTasks.some((task) => task.topic === 'deadline')).toBe(true);
  });

  it('routes an entity Board of Review owner to counsel and withholds self-filing', () => {
    const caseView = view({
      report: {
        status: 'delivered',
        delivered_at: '2026-12-12T00:00:00Z',
        filing_status: 'ready_to_file',
      },
      countyRule: countyFixture({ county_fips: '17031' }),
      jurisdiction: {
        countyFips: '17031',
        township: 'Lake',
        forumId: 'cook_board_individual_owner',
        ownershipKind: 'entity',
      },
    });

    expect(caseView.nextAction.kind).toBe('counsel_review');
    expect(caseView.nextAction.title).toMatch(/counsel/i);
    expect(happensNextLabel(caseView.nextAction.kind)).toBe('Qualified counsel review');
    expect(caseView.nextAction.description).not.toMatch(/file in your own name/i);
    expect(caseView.verificationTasks.some((task) => task.topic === 'filing_authority')).toBe(true);
  });
});
