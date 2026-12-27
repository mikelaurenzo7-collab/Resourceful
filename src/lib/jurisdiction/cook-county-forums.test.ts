import { describe, expect, it } from 'vitest';

import {
  COOK_ASSESSOR_SMARTFILE_FORUM,
  COOK_BOARD_INDIVIDUAL_OWNER_FORUM,
  COOK_FORUM_RECORDS,
  COOK_RULES_VERIFIED_DATE,
  evaluateCookForumCheckout,
  isStaleCookCountyRule,
  resolveCookDeadlinePromise,
} from './cook-county-forums';

describe('Cook County forum records', () => {
  it('stores Assessor SmartFile and Board individual-owner filing as separate forums', () => {
    expect(COOK_FORUM_RECORDS).toHaveLength(2);
    expect(COOK_ASSESSOR_SMARTFILE_FORUM.forumId).toBe('cook_assessor_smartfile');
    expect(COOK_BOARD_INDIVIDUAL_OWNER_FORUM.forumId).toBe('cook_board_individual_owner');
    expect(COOK_ASSESSOR_SMARTFILE_FORUM.filingAuthority).toBe('Cook County Assessor');
    expect(COOK_BOARD_INDIVIDUAL_OWNER_FORUM.filingAuthority).toBe('Cook County Board of Review');
    expect(COOK_ASSESSOR_SMARTFILE_FORUM.phone).toBe('(312) 443-7550');
    expect(COOK_BOARD_INDIVIDUAL_OWNER_FORUM.phone).toBe('(312) 603-5542');
    expect(COOK_ASSESSOR_SMARTFILE_FORUM.taxYear).toBe(2026);
    expect(COOK_BOARD_INDIVIDUAL_OWNER_FORUM.taxYear).toBe(2026);
    expect(COOK_ASSESSOR_SMARTFILE_FORUM.verifiedDate).toBe(COOK_RULES_VERIFIED_DATE);
    expect(COOK_BOARD_INDIVIDUAL_OWNER_FORUM.verifiedDate).toBe('2026-12-27');
    expect(COOK_ASSESSOR_SMARTFILE_FORUM.namedReviewer).toBeNull();
    expect(COOK_BOARD_INDIVIDUAL_OWNER_FORUM.namedReviewer).toBeNull();
    expect(COOK_ASSESSOR_SMARTFILE_FORUM.sources.every((source) => source.url.startsWith('https://'))).toBe(true);
    expect(COOK_BOARD_INDIVIDUAL_OWNER_FORUM.sources.every((source) => source.url.startsWith('https://'))).toBe(true);
    expect(COOK_ASSESSOR_SMARTFILE_FORUM.authorityNotes.join(' ')).toMatch(/not a prerequisite/i);
    expect(COOK_BOARD_INDIVIDUAL_OWNER_FORUM.authorityNotes.join(' ')).not.toMatch(/file with the Assessor first/i);
  });

  it('rejects the stale single-county verification date', () => {
    expect(isStaleCookCountyRule('2026-03-27', new Date('2026-12-27T12:00:00Z'))).toBe(true);
    expect(isStaleCookCountyRule('2026-12-27', new Date('2026-12-27T12:00:00Z'))).toBe(false);
  });

  it('blocks deadline promises for closed Assessor windows and unpublished Board windows', () => {
    expect(resolveCookDeadlinePromise({
      forumId: 'cook_assessor_smartfile',
      township: 'Bloom',
    })).toMatchObject({
      allowed: false,
      status: 'closed',
      closeDate: '2026-12-17',
    });

    expect(resolveCookDeadlinePromise({
      forumId: 'cook_board_individual_owner',
      township: 'Palatine',
    })).toMatchObject({
      allowed: false,
      status: 'pre_file',
      closeDate: null,
    });

    expect(resolveCookDeadlinePromise({
      forumId: 'cook_board_individual_owner',
      township: 'Oak Park',
    })).toMatchObject({
      allowed: false,
      status: 'closed',
    });
  });

  it('can read an open Board township date without opening checkout', () => {
    const deadline = resolveCookDeadlinePromise({
      forumId: 'cook_board_individual_owner',
      township: 'Lake',
    });
    const checkout = evaluateCookForumCheckout(new Date('2026-12-27T12:00:00Z'));

    expect(deadline).toMatchObject({
      allowed: true,
      closeDate: '2026-12-30',
    });
    expect(checkout.allowed).toBe(false);
    expect(COOK_ASSESSOR_SMARTFILE_FORUM.checkoutAllowed).toBe(false);
    expect(COOK_BOARD_INDIVIDUAL_OWNER_FORUM.checkoutAllowed).toBe(false);
    expect(checkout.message).toMatch(/named reviewer has not signed/i);
    expect(checkout.message).toMatch(/time zone is unverified/i);
  });
});
