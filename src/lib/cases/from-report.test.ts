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
      uploadRecorded: false,
    });
  });

  it('reads confirmation and receipt proof stored by the customer app API', () => {
    expect(
      filingProofFromFormSubmission({
        confirmation_number: null,
        notes: 'filing_proof:{"confirmation_number":null,"receipt_storage_path":"rpt_1/other_00_receipt.jpg"}',
        submission_status: 'submitted',
        prefill_data: null,
      })
    ).toEqual({
      confirmationNumber: null,
      trackingNumber: null,
      receiptRecorded: false,
      uploadRecorded: true,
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
