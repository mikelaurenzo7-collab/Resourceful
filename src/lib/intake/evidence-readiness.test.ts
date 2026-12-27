import { describe, expect, it } from 'vitest';
import { buildEvidenceReadiness, type EvidenceReadinessInput } from './evidence-readiness';

const residentialAppeal: EvidenceReadinessInput = {
  serviceType: 'tax_appeal',
  propertyType: 'residential',
  addressLine1: '123 Main St',
  hasTaxBill: false,
  propertyIssues: ['water_damage'],
  additionalNotes: '',
  desiredOutcome: '',
  ownershipKind: 'individual',
  township: '',
  ownerOccupied: true,
  ownerOccupiedAreaPct: '',
  yearsOwned: '1_to_3',
  previousAppeal: true,
  previousAppealYear: '2024',
  previousAppealOutcome: 'denied',
  previousAppealReference: '',
  previousAppealEvidenceAvailable: false,
  occupancyPct: '',
  vacancyPct: '',
  occupancyEffectiveDate: '',
  unitCount: '',
  tenantCount: '',
  occupiedUnitCount: '',
  vacantUnitCount: '',
  rentRollAvailable: null,
  leaseEvidenceAvailable: null,
  homesteadExemptionClaimed: false,
  recentPurchasePriceAvailable: null,
  inspectionScope: '',
  inspectionDate: '',
  inspectionAccessLimitations: '',
  retrospectiveConditionEvidenceAvailable: null,
};

describe('pre-payment evidence readiness', () => {
  it('separates required, recommended, and optional items', () => {
    const review = buildEvidenceReadiness(residentialAppeal);

    expect(review.required.map((item) => item.id)).toEqual([
      'property_identity',
      'owner_occupancy',
      'years_owned',
      'previous_appeal',
      'previous_appeal_year',
      'homestead_statement',
    ]);
    expect(review.recommended.some((item) => item.id === 'prior_appeal_documents')).toBe(true);
    expect(review.recommended.some((item) => item.id === 'condition_photos')).toBe(true);
    expect(review.optional.some((item) => item.id === 'repair_estimates')).toBe(true);
    expect(review.blockingMissing).toHaveLength(0);
  });

  it('blocks checkout when required occupancy answers are missing', () => {
    const review = buildEvidenceReadiness({
      ...residentialAppeal,
      ownerOccupied: null,
      yearsOwned: '',
      previousAppeal: null,
    });

    expect(review.blockingMissing.map((item) => item.id)).toEqual([
      'owner_occupancy',
      'years_owned',
      'previous_appeal',
    ]);
  });

  it('asks income properties for occupancy percentages as owner statements', () => {
    const review = buildEvidenceReadiness({
      ...residentialAppeal,
      propertyType: 'commercial',
      ownerOccupied: false,
      occupancyPct: '',
      vacancyPct: '40',
      homesteadExemptionClaimed: null,
    });

    expect(review.required.some((item) => item.id === 'commercial_occupancy' && item.status === 'ready')).toBe(true);
    expect(review.recommended.some((item) => item.id === 'rent_roll')).toBe(true);
  });
});
