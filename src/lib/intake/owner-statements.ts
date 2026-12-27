import type {
  PreviousAppealOutcome,
  PropertyType,
  ServiceType,
  YearsOwnedRange,
} from '@/types/database';

export const YEARS_OWNED_OPTIONS: { value: YearsOwnedRange; label: string }[] = [
  { value: 'less_than_1', label: 'Less than 1 year' },
  { value: '1_to_3', label: '1-3 years' },
  { value: '3_to_5', label: '3-5 years' },
  { value: '5_to_10', label: '5-10 years' },
  { value: '10_plus', label: '10+ years' },
];

export const PREVIOUS_APPEAL_OUTCOMES: { value: PreviousAppealOutcome; label: string }[] = [
  { value: 'reduced', label: 'Assessment was reduced' },
  { value: 'denied', label: 'Appeal was denied' },
  { value: 'withdrawn', label: 'Appeal was withdrawn' },
  { value: 'pending', label: 'Appeal is still pending' },
  { value: 'unknown', label: 'I do not remember the outcome' },
];

export type OwnershipKind = 'individual' | 'entity' | 'unknown';

export interface IntakeOwnerStatementInput {
  serviceType: ServiceType | null;
  propertyType: PropertyType | null;
  ownershipKind: OwnershipKind | null;
  township: string;
  ownerOccupied: boolean | null;
  ownerOccupiedAreaPct: string;
  yearsOwned: YearsOwnedRange | '';
  previousAppeal: boolean | null;
  previousAppealYear: string;
  previousAppealOutcome: PreviousAppealOutcome | '';
  previousAppealReference: string;
  previousAppealEvidenceAvailable: boolean | null;
  occupancyPct: string;
  vacancyPct: string;
  occupancyEffectiveDate: string;
  unitCount: string;
  tenantCount: string;
  occupiedUnitCount: string;
  vacantUnitCount: string;
  rentRollAvailable: boolean | null;
  leaseEvidenceAvailable: boolean | null;
  homesteadExemptionClaimed: boolean | null;
  recentPurchasePriceAvailable: boolean | null;
  inspectionScope: string;
  inspectionDate: string;
  inspectionAccessLimitations: string;
  retrospectiveConditionEvidenceAvailable: boolean | null;
}

export function isIncomeLikeProperty(propertyType: PropertyType | null): boolean {
  return propertyType === 'commercial' || propertyType === 'industrial' || propertyType === 'agricultural';
}

export function parseOptionalPercent(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) return null;
  return parsed;
}

export function parseOptionalCount(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 0) return null;
  return parsed;
}

export function yearsOwnedLabel(range: YearsOwnedRange | '' | null | undefined): string {
  return YEARS_OWNED_OPTIONS.find((option) => option.value === range)?.label ?? 'Not provided';
}

const LEGACY_YEARS_OWNED: Record<string, YearsOwnedRange> = {
  'Less than 1 year': 'less_than_1',
  '1-3 years': '1_to_3',
  '3-5 years': '3_to_5',
  '5-10 years': '5_to_10',
  '10+ years': '10_plus',
};

export function normalizeYearsOwned(value: unknown): YearsOwnedRange | '' {
  if (typeof value !== 'string' || !value) return '';
  if (YEARS_OWNED_OPTIONS.some((option) => option.value === value)) {
    return value as YearsOwnedRange;
  }
  return LEGACY_YEARS_OWNED[value] ?? '';
}

export function situationAnswersComplete(input: IntakeOwnerStatementInput): boolean {
  if (input.serviceType !== 'tax_appeal') return true;
  if (input.ownerOccupied === null || !input.yearsOwned || input.previousAppeal === null) {
    return false;
  }
  if (input.ownershipKind === null) {
    return false;
  }
  if (input.previousAppeal && !/^\d{4}$/.test(input.previousAppealYear.trim())) {
    return false;
  }
  if (input.previousAppeal && !input.previousAppealOutcome) {
    return false;
  }
  if (input.ownerOccupied && input.homesteadExemptionClaimed === null && input.propertyType === 'residential') {
    return false;
  }
  if (input.yearsOwned === 'less_than_1' && input.recentPurchasePriceAvailable === null) {
    return false;
  }
  if (input.ownerOccupied === false && input.propertyType === 'residential' && input.leaseEvidenceAvailable === null) {
    return false;
  }
  if (isIncomeLikeProperty(input.propertyType)) {
    if (parseOptionalPercent(input.occupancyPct) === null && parseOptionalPercent(input.vacancyPct) === null) {
      return false;
    }
  }
  return true;
}

export function buildOwnerStatementPayload(input: IntakeOwnerStatementInput) {
  const occupancyPct = parseOptionalPercent(input.occupancyPct);
  const vacancyPct = parseOptionalPercent(input.vacancyPct)
    ?? (occupancyPct == null ? null : Math.max(0, 100 - occupancyPct));

  return {
    owner_occupied: input.ownerOccupied,
    owner_occupied_area_pct: parseOptionalPercent(input.ownerOccupiedAreaPct),
    years_owned_range: input.yearsOwned || null,
    previous_appeal: input.previousAppeal,
    previous_appeal_year: input.previousAppeal ? input.previousAppealYear.trim() || null : null,
    previous_appeal_outcome: input.previousAppeal ? (input.previousAppealOutcome || null) : null,
    previous_appeal_reference: input.previousAppeal ? input.previousAppealReference.trim() || null : null,
    previous_appeal_evidence_available: input.previousAppeal ? input.previousAppealEvidenceAvailable : null,
    occupancy_pct: occupancyPct,
    vacancy_pct: vacancyPct,
    occupancy_effective_date: input.occupancyEffectiveDate.trim() || null,
    unit_count: parseOptionalCount(input.unitCount),
    tenant_count: parseOptionalCount(input.tenantCount),
    occupied_unit_count: parseOptionalCount(input.occupiedUnitCount),
    vacant_unit_count: parseOptionalCount(input.vacantUnitCount),
    rent_roll_available: input.rentRollAvailable,
    lease_evidence_available: input.leaseEvidenceAvailable,
    homestead_exemption_claimed: input.ownerOccupied ? input.homesteadExemptionClaimed : null,
    recent_purchase_price_available: input.yearsOwned === 'less_than_1' ? input.recentPurchasePriceAvailable : null,
    inspection_scope: input.inspectionScope.trim() || null,
    inspection_date: input.inspectionDate.trim() || null,
    inspection_access_limitations: input.inspectionAccessLimitations.trim() || null,
    retrospective_condition_evidence_available: input.retrospectiveConditionEvidenceAvailable,
  };
}
