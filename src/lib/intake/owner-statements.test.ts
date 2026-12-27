import { describe, expect, it } from 'vitest';
import { reportCreateSchema } from '@/lib/validations/report';
import {
  buildOwnerStatementPayload,
  situationAnswersComplete,
  type IntakeOwnerStatementInput,
} from './owner-statements';

const baseInput: IntakeOwnerStatementInput = {
  serviceType: 'tax_appeal',
  propertyType: 'residential',
  ownershipKind: 'individual',
  township: '',
  ownerOccupied: true,
  ownerOccupiedAreaPct: '',
  yearsOwned: '3_to_5',
  previousAppeal: false,
  previousAppealYear: '',
  previousAppealOutcome: '',
  previousAppealReference: '',
  previousAppealEvidenceAvailable: null,
  occupancyPct: '',
  vacancyPct: '',
  occupancyEffectiveDate: '',
  unitCount: '',
  tenantCount: '',
  occupiedUnitCount: '',
  vacantUnitCount: '',
  rentRollAvailable: null,
  leaseEvidenceAvailable: null,
  homesteadExemptionClaimed: true,
  recentPurchasePriceAvailable: null,
  inspectionScope: '',
  inspectionDate: '',
  inspectionAccessLimitations: '',
  retrospectiveConditionEvidenceAvailable: null,
};

describe('intake owner statements', () => {
  it('requires occupancy, years owned, and prior appeal for tax appeals', () => {
    expect(situationAnswersComplete({ ...baseInput, ownerOccupied: null })).toBe(false);
    expect(situationAnswersComplete({ ...baseInput, ownershipKind: null })).toBe(false);
    expect(situationAnswersComplete(baseInput)).toBe(true);
  });

  it('requires prior appeal year and outcome when a previous appeal is reported', () => {
    expect(situationAnswersComplete({
      ...baseInput,
      previousAppeal: true,
    })).toBe(false);
    expect(situationAnswersComplete({
      ...baseInput,
      previousAppeal: true,
      previousAppealYear: '2024',
      previousAppealOutcome: 'denied',
    })).toBe(true);
  });

  it('maps wizard answers onto structured report fields', () => {
    const payload = buildOwnerStatementPayload({
      ...baseInput,
      previousAppeal: true,
      previousAppealYear: '2024',
      previousAppealOutcome: 'reduced',
      previousAppealReference: 'BOR-19',
      previousAppealEvidenceAvailable: true,
    });

    expect(payload).toMatchObject({
      owner_occupied: true,
      years_owned_range: '3_to_5',
      previous_appeal: true,
      previous_appeal_year: '2024',
      previous_appeal_outcome: 'reduced',
      previous_appeal_reference: 'BOR-19',
      homestead_exemption_claimed: true,
    });
  });

  it('accepts structured owner statements on report creation without using additional_notes', () => {
    const result = reportCreateSchema.safeParse({
      client_email: 'owner@example.com',
      property_address: '123 Main St',
      property_type: 'residential',
      service_type: 'tax_appeal',
      additional_notes: 'Basement moisture after heavy rain',
      owner_occupied: true,
      years_owned_range: '5_to_10',
      previous_appeal: true,
      previous_appeal_year: '2023',
      previous_appeal_outcome: 'denied',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.owner_occupied).toBe(true);
      expect(result.data.years_owned_range).toBe('5_to_10');
      expect(result.data.previous_appeal_year).toBe('2023');
      expect(result.data.additional_notes).toBe('Basement moisture after heavy rain');
    }
  });
});
