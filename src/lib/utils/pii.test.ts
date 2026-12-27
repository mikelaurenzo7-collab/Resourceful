import { describe, expect, it } from 'vitest';

import { maskEmails, maskPiiValue, maskPhones } from './pii';

describe('PII masking', () => {
  it('masks emails and phone numbers in free text', () => {
    expect(maskEmails('Contact owner@example.com today')).toBe('Contact [EMAIL] today');
    expect(maskPhones('Call (312) 555-0199')).toBe('Call [PHONE]');
  });

  it('masks personal fields and nested values', () => {
    expect(
      maskPiiValue({
        reportId: 'rpt_123',
        client_email: 'owner@example.com',
        client_name: 'Jordan Lee',
        phone: '312-555-0199',
        property_address: '1408 Westover Road',
        nested: { email: 'admin@example.com', note: 'Write to owner@example.com' },
      }),
    ).toEqual({
      reportId: 'rpt_123',
      client_email: '[EMAIL]',
      client_name: '[NAME]',
      phone: '[PHONE]',
      property_address: '[ADDRESS]',
      nested: { email: '[EMAIL]', note: 'Write to [EMAIL]' },
    });
  });
});
