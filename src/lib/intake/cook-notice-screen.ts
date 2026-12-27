import { formatPrice, getPriceBreakdown } from '@/config/pricing';
import {
  CONSERVATIVE_APPEAL_REDUCTION,
} from '@/lib/intake/case-sale-readiness';
import {
  evaluateCookForumCheckout,
  findCookTownshipWindow,
  resolveCookDeadlinePromise,
} from '@/lib/jurisdiction/cook-county-forums';

export interface CookNoticeScreenInput {
  township: string;
  pin: string;
  taxYear: string;
  assessedValue: string;
  taxAmount?: string;
}

export interface CookNoticeScreenResult {
  complete: boolean;
  checkoutAllowed: false;
  meritsInvestigation: boolean | null;
  meritsLabel: string;
  deadlineLabel: string;
  deadlineNeedsVerification: boolean;
  costLabel: string;
  nextStep: string;
  missingFields: string[];
  assumptions: string[];
}

function parsePositiveNumber(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = Number(value.replace(/[^0-9.]/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function normalizePin(pin: string): string {
  return pin.replace(/\D/g, '');
}

export function evaluateCookNoticeScreen(input: CookNoticeScreenInput): CookNoticeScreenResult {
  const missingFields: string[] = [];
  const township = input.township.trim();
  const pinDigits = normalizePin(input.pin);
  const taxYear = input.taxYear.trim();
  const assessedValue = parsePositiveNumber(input.assessedValue);
  const taxAmount = parsePositiveNumber(input.taxAmount);

  if (!township) missingFields.push('Township from the assessment notice');
  if (pinDigits.length < 10) missingFields.push('Parcel identification number (PIN) from the notice');
  if (!/^\d{4}$/.test(taxYear)) missingFields.push('Tax year from the notice');
  if (assessedValue == null) missingFields.push('Assessed value from the notice');

  const price = getPriceBreakdown('tax_appeal', 'residential', 'auto', assessedValue != null);
  const costLabel = price.hasTaxBillDiscount
    ? `Case Analysis base ${formatPrice(price.baseCents)}. Notice discount ${formatPrice(price.discountCents)}. Amount due ${formatPrice(price.dueCents)} if checkout later opens.`
    : `Case Analysis ${formatPrice(price.baseCents)}.`;

  const checkout = evaluateCookForumCheckout();
  const assumptions = [
    'This screen uses the owner-entered notice fields. It does not look up Maps or county records.',
    'No independent comparable-sales valuation has been completed.',
    `A conservative screen assumes at most a ${Math.round(CONSERVATIVE_APPEAL_REDUCTION * 100)}% reduction in annual tax when a tax amount is entered.`,
    'Checkout stays closed until address, county, forum, deadline, and authority are verified.',
    checkout.message,
  ];

  if (missingFields.length > 0) {
    return {
      complete: false,
      checkoutAllowed: false,
      meritsInvestigation: null,
      meritsLabel: 'The notice is incomplete, so Resourceful cannot tell whether an appeal merits investigation.',
      deadlineLabel: 'Deadline still needs verification.',
      deadlineNeedsVerification: true,
      costLabel,
      nextStep: 'Enter the township, PIN, tax year, and assessed value from the assessment notice.',
      missingFields,
      assumptions,
    };
  }

  const assessorDeadline = resolveCookDeadlinePromise({
    forumId: 'cook_assessor_smartfile',
    township,
  });
  const boardDeadline = resolveCookDeadlinePromise({
    forumId: 'cook_board_individual_owner',
    township,
  });
  const townshipKnown =
    Boolean(findCookTownshipWindow('cook_assessor_smartfile', township)) ||
    Boolean(findCookTownshipWindow('cook_board_individual_owner', township));

  let deadlineLabel: string;
  const deadlineNeedsVerification = true;
  if (!townshipKnown) {
    deadlineLabel = 'This township is not in the stored Cook windows. Deadline still needs verification. No filing date is promised.';
  } else if (!assessorDeadline.allowed && !boardDeadline.allowed) {
    deadlineLabel = `${assessorDeadline.message} ${boardDeadline.message} Deadline still needs verification.`;
  } else if (boardDeadline.allowed && boardDeadline.closeDate) {
    deadlineLabel = `Published Board of Review close date for ${boardDeadline.township}: ${boardDeadline.closeDate}. Closing hour and time zone still need verification. No checkout deadline is promised.`;
  } else if (assessorDeadline.allowed && assessorDeadline.closeDate) {
    deadlineLabel = `Published Assessor close date for ${assessorDeadline.township}: ${assessorDeadline.closeDate}. Closing hour and time zone still need verification. No checkout deadline is promised.`;
  } else {
    deadlineLabel = 'Deadline still needs verification. No filing date is promised.';
  }

  const feeDollars = price.dueCents / 100;
  const conservativeSavings = taxAmount != null ? taxAmount * CONSERVATIVE_APPEAL_REDUCTION : null;
  const lowBenefit =
    conservativeSavings != null && conservativeSavings < feeDollars;

  let meritsInvestigation: boolean | null = true;
  let meritsLabel: string;
  if (lowBenefit) {
    meritsInvestigation = false;
    meritsLabel = `A conservative 10% reduction of the entered annual tax is about $${Math.round(conservativeSavings ?? 0)}, which is below the ${formatPrice(price.dueCents)} Case Analysis fee. A paid appeal may not merit investigation on these numbers.`;
  } else if (taxAmount == null) {
    meritsInvestigation = null;
    meritsLabel = `The notice shows an assessed value of $${assessedValue?.toLocaleString('en-US')}. Without the annual tax amount, Resourceful cannot finish the conservative benefit screen. An appeal may still merit investigation after the tax amount is added.`;
  } else {
    meritsLabel = `The notice has a PIN, tax year ${taxYear}, and assessed value. A conservative screen does not promise savings, but the file is complete enough to investigate further.`;
  }

  const nextStep = lowBenefit
    ? 'Confirm the tax amount on the notice. If you only want a valuation, start the separate Independent Value Workfile. Checkout stays closed.'
    : 'Keep the notice, confirm the township window, and gather condition or sales evidence. Official Cook filing can be free. Checkout stays closed.';

  return {
    complete: true,
    checkoutAllowed: false,
    meritsInvestigation,
    meritsLabel,
    deadlineLabel,
    deadlineNeedsVerification,
    costLabel,
    nextStep,
    missingFields,
    assumptions,
  };
}
