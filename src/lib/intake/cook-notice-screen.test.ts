import { describe, expect, it } from 'vitest';
import { evaluateCookNoticeScreen } from './cook-notice-screen';
import { getCookTownshipNames } from '@/lib/jurisdiction/cook-county-forums';

const completeNotice = {
  township: 'Bloom',
  pin: '20-00-000-000-0000',
  taxYear: '2026',
  assessedValue: '280000',
  taxAmount: '6200',
};

describe('Cook notice screening', () => {
  it('lists stored townships without needing a Maps lookup', () => {
    expect(getCookTownshipNames()).toContain('Bloom');
    expect(getCookTownshipNames()).toContain('Lake');
  });

  it('asks for notice fields before judging whether an appeal merits investigation', () => {
    const screen = evaluateCookNoticeScreen({
      township: '',
      pin: '',
      taxYear: '',
      assessedValue: '',
    });

    expect(screen.complete).toBe(false);
    expect(screen.checkoutAllowed).toBe(false);
    expect(screen.meritsInvestigation).toBeNull();
    expect(screen.deadlineNeedsVerification).toBe(true);
    expect(screen.missingFields.length).toBeGreaterThan(0);
  });

  it('screens a Cook notice without opening checkout', () => {
    const screen = evaluateCookNoticeScreen(completeNotice);

    expect(screen.complete).toBe(true);
    expect(screen.checkoutAllowed).toBe(false);
    expect(screen.meritsInvestigation).toBe(true);
    expect(screen.deadlineNeedsVerification).toBe(true);
    expect(screen.deadlineLabel).toMatch(/closed|verification|promised/i);
    expect(screen.costLabel).toMatch(/\$49/);
    expect(screen.costLabel).toMatch(/\$42/);
    expect(screen.nextStep).toMatch(/Checkout stays closed/);
  });

  it('does not promise a deadline for a closed Bloom Assessor window', () => {
    const screen = evaluateCookNoticeScreen(completeNotice);
    expect(screen.deadlineLabel).toMatch(/will not promise a current filing deadline/i);
  });

  it('refuses a low-benefit notice without opening checkout', () => {
    const screen = evaluateCookNoticeScreen({
      ...completeNotice,
      taxAmount: '200',
    });

    expect(screen.meritsInvestigation).toBe(false);
    expect(screen.checkoutAllowed).toBe(false);
    expect(screen.nextStep).toMatch(/Checkout stays closed/);
  });
});
