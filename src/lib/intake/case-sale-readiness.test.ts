import { describe, expect, it } from 'vitest';

import {
  caseSaleReadinessFromReportCreate,
  evaluateCaseSaleReadiness,
  type CaseSaleReadinessInput,
} from './case-sale-readiness';

const weakAppeal: CaseSaleReadinessInput = {
  serviceType: 'tax_appeal',
  propertyType: 'residential',
  hasTaxBill: false,
  taxAmount: null,
  assessedValue: null,
  propertyIssues: [],
  additionalNotes: 'The assessment looks high.',
  desiredOutcome: 'See whether an appeal is worth it.',
  yearsOwned: '3_to_5',
  recentPurchasePriceAvailable: null,
  previousAppeal: false,
  previousAppealOutcome: '',
  previousAppealEvidenceAvailable: null,
};

describe('pre-payment case sale readiness', () => {
  it('refuses a weak tax-appeal sale and still allows a valuation purchase', () => {
    const review = evaluateCaseSaleReadiness(weakAppeal);

    expect(review.appealSaleAllowed).toBe(false);
    expect(review.valuationSaleAllowed).toBe(true);
    expect(review.reason).toBe('weak_evidence');
    expect(review.why).toMatch(/will not sell a tax-appeal case/i);
    expect(review.assumptions.length).toBeGreaterThan(0);
    expect(review.missingEvidence.some((item) => /tax bill/i.test(item))).toBe(true);
    expect(review.nextSteps.some((item) => /assessment notice or tax bill/i.test(item))).toBe(true);
    expect(review.nextSteps.some((item) => /Independent Value Workfile/i.test(item))).toBe(true);
  });

  it('refuses a tax-appeal sale when conservative savings cannot cover the fee', () => {
    const review = evaluateCaseSaleReadiness({
      ...weakAppeal,
      hasTaxBill: true,
      assessedValue: 180000,
      taxAmount: 300,
      propertyIssues: ['water_damage'],
    });

    expect(review.appealSaleAllowed).toBe(false);
    expect(review.reason).toBe('minimal_benefit');
    expect(review.valuationSaleAllowed).toBe(true);
  });

  it('allows a plausible tax-appeal case with a notice and a documented issue', () => {
    const review = evaluateCaseSaleReadiness({
      ...weakAppeal,
      hasTaxBill: true,
      assessedValue: 420000,
      taxAmount: 7800,
      propertyIssues: ['foundation_cracks'],
    });

    expect(review.appealSaleAllowed).toBe(true);
    expect(review.reason).toBeNull();
  });

  it('does not apply the appeal-sale refusal to a valuation assignment', () => {
    const review = evaluateCaseSaleReadiness({
      ...weakAppeal,
      serviceType: 'pre_listing',
    });

    expect(review.appealSaleAllowed).toBe(true);
    expect(review.valuationSaleAllowed).toBe(true);
  });

  it('maps a report-create payload onto the same weak-case refusal', () => {
    const review = caseSaleReadinessFromReportCreate({
      service_type: 'tax_appeal',
      property_type: 'residential',
      has_tax_bill: false,
      property_issues: [],
      additional_notes: 'Please review.',
      years_owned_range: '5_to_10',
    });

    expect(review.appealSaleAllowed).toBe(false);
    expect(review.reason).toBe('weak_evidence');
  });
});
