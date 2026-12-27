import { describe, expect, it } from 'vitest';

import { maskSentryEvent } from './mask-event';

describe('Sentry event masking', () => {
  it('masks personal information and strips user identifiers', () => {
    const event = maskSentryEvent({
      message: 'Failed for owner@example.com at 312-555-0199',
      exception: { values: [{ value: 'Lookup failed for owner@example.com' }] },
      breadcrumbs: [{ message: 'Submitted by owner@example.com' }],
      user: {
        email: 'owner@example.com',
        username: 'jordan',
        ip_address: '203.0.113.10',
      },
    });

    expect(event.message).toBe('Failed for [EMAIL] at [PHONE]');
    expect(event.exception?.values?.[0]?.value).toBe('Lookup failed for [EMAIL]');
    expect(event.breadcrumbs?.[0]?.message).toBe('Submitted by [EMAIL]');
    expect(event.user).toEqual({});
  });
});
