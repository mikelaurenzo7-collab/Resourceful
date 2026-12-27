import { describe, expect, it } from 'vitest';
import { mapReportToNextAction, type NextActionInput } from './next-action';

const base: NextActionInput = {
  status: 'delivered',
  serviceType: 'tax_appeal',
  filingStatus: 'not_started',
  filedAt: null,
  filingMethod: null,
  appealOutcome: null,
  photosSkipped: true,
  photoCount: 2,
  pipelineErrorLog: null,
  filingProof: {
    filingStatus: 'not_started',
    filedAt: null,
    filingMethod: null,
    confirmationNumber: null,
    receiptStoragePath: null,
  },
};

describe('customer next-action mapping', () => {
  it('asks the owner to finish intake before payment', () => {
    expect(mapReportToNextAction({ ...base, status: 'intake' }).code).toBe('complete_intake');
  });

  it('asks for photos when analysis is underway and none were uploaded', () => {
    expect(
      mapReportToNextAction({
        ...base,
        status: 'processing',
        photosSkipped: false,
        photoCount: 0,
      }).code
    ).toBe('add_evidence');
  });

  it('asks the owner to file after a delivered tax-appeal workfile', () => {
    expect(mapReportToNextAction(base).code).toBe('file_appeal');
  });

  it('does not treat date and method as filed without confirmation or a receipt', () => {
    const action = mapReportToNextAction({
      ...base,
      filingStatus: 'filed',
      filedAt: '2026-07-01',
      filingMethod: 'online',
      filingProof: {
        filingStatus: 'filed',
        filedAt: '2026-07-01',
        filingMethod: 'online',
        confirmationNumber: null,
        receiptStoragePath: null,
      },
    });

    expect(action.code).toBe('record_filing_proof');
    expect(action.description).toContain('confirmation number or a receipt');
  });

  it('moves to outcome recording once durable filing proof exists', () => {
    expect(
      mapReportToNextAction({
        ...base,
        filingStatus: 'filed',
        filedAt: '2026-07-01',
        filingMethod: 'mail',
        filingProof: {
          filingStatus: 'filed',
          filedAt: '2026-07-01',
          filingMethod: 'mail',
          confirmationNumber: 'BR-1042',
          receiptStoragePath: null,
        },
      }).code
    ).toBe('record_outcome');
  });

  it('asks for hearing prep when a hearing is scheduled and proof is on record', () => {
    expect(
      mapReportToNextAction({
        ...base,
        filingStatus: 'hearing_scheduled',
        filedAt: '2026-07-01',
        filingMethod: 'online',
        filingProof: {
          filingStatus: 'hearing_scheduled',
          filedAt: '2026-07-01',
          filingMethod: 'online',
          confirmationNumber: null,
          receiptStoragePath: 'report-1/other_00_receipt.jpg',
        },
      }).code
    ).toBe('prepare_hearing');
  });

  it('closes the loop after a final outcome', () => {
    expect(
      mapReportToNextAction({
        ...base,
        filingStatus: 'closed',
        appealOutcome: 'won',
        filedAt: '2026-07-01',
        filingMethod: 'online',
      }).code
    ).toBe('case_complete');
  });
});
