import { describe, expect, it } from 'vitest';
import { isAppealFiledWithProof, validateAppFilingProof } from './filing-proof';

describe('app filing proof', () => {
  it('rejects date and method without confirmation or a receipt', () => {
    const result = validateAppFilingProof({
      filedAt: '2026-07-01',
      filingMethod: 'online',
      confirmationNumber: '',
      hasReceipt: false,
      now: new Date('2026-07-18T12:00:00Z'),
    });

    expect(result.valid).toBe(false);
    expect(result.error).toContain('confirmation number or upload a receipt');
  });

  it('accepts a confirmation number with date and method', () => {
    expect(
      validateAppFilingProof({
        filedAt: '2026-07-01',
        filingMethod: 'mail',
        confirmationNumber: '  USPS-9981  ',
        hasReceipt: false,
        now: new Date('2026-07-18T12:00:00Z'),
      })
    ).toMatchObject({
      valid: true,
      confirmationNumber: 'USPS-9981',
    });
  });

  it('accepts a receipt photo without a confirmation number', () => {
    expect(
      validateAppFilingProof({
        filedAt: '2026-07-01',
        filingMethod: 'in_person',
        confirmationNumber: null,
        hasReceipt: true,
        now: new Date('2026-07-18T12:00:00Z'),
      }).valid
    ).toBe(true);
  });

  it('does not treat a filed status as proven without durable proof', () => {
    expect(
      isAppealFiledWithProof({
        filingStatus: 'filed',
        filedAt: '2026-07-01',
        filingMethod: 'online',
        confirmationNumber: null,
        receiptStoragePath: null,
      })
    ).toBe(false);
  });
});
