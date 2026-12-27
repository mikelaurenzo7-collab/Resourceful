import { describe, expect, it } from 'vitest';
import { filingProofFromFormSubmission, toCaseCountyRuleInput } from './from-report';

describe('filingProofFromFormSubmission', () => {
  it('reads confirmation, tracking, and receipt flags from a submission row', () => {
    expect(
      filingProofFromFormSubmission({
        confirmation_number: 'WEB-22',
        notes: null,
        submission_status: 'submitted',
        prefill_data: { tracking_number: '9400 1111', receipt_recorded: true },
      })
    ).toEqual({
      confirmationNumber: 'WEB-22',
      trackingNumber: '9400 1111',
      receiptRecorded: true,
    });
  });
});

describe('toCaseCountyRuleInput', () => {
  it('fails closed to hearing required when the county flag is missing', () => {
    expect(toCaseCountyRuleInput({ appeal_deadline_rule: 'Verify with the county' })?.hearing_typically_required).toBe(
      true
    );
  });
});
