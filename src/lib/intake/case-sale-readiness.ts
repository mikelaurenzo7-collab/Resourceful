import { getPriceCents } from '@/config/pricing';
import type { PropertyType, ServiceType, YearsOwnedRange } from '@/types/database';

export const CONSERVATIVE_APPEAL_REDUCTION = 0.1;

export type CaseSaleRefusalReason = 'weak_evidence' | 'minimal_benefit';

export interface CaseSaleReadinessInput {
  serviceType: ServiceType | null;
  propertyType: PropertyType | null;
  hasTaxBill: boolean;
  taxAmount: number | null;
  assessedValue: number | null;
  propertyIssues: string[];
  additionalNotes: string;
  desiredOutcome: string;
  yearsOwned: YearsOwnedRange | '';
  recentPurchasePriceAvailable: boolean | null;
  previousAppeal: boolean | null;
  previousAppealOutcome: string;
  previousAppealEvidenceAvailable: boolean | null;
}

export interface CaseSaleReadiness {
  appealSaleAllowed: boolean;
  valuationSaleAllowed: boolean;
  reason: CaseSaleRefusalReason | null;
  why: string;
  assumptions: string[];
  missingEvidence: string[];
  nextSteps: string[];
}

const OPEN_SALE: CaseSaleReadiness = {
  appealSaleAllowed: true,
  valuationSaleAllowed: true,
  reason: null,
  why: '',
  assumptions: [],
  missingEvidence: [],
  nextSteps: [],
};

function hasRecentPurchaseLead(input: CaseSaleReadinessInput): boolean {
  return input.yearsOwned === 'less_than_1' && input.recentPurchasePriceAvailable === true;
}

function missingEvidenceFor(input: CaseSaleReadinessInput): string[] {
  const missing: string[] = [];

  if (!input.hasTaxBill) {
    missing.push('Assessment notice or tax bill confirming the appealed value, tax year, and parcel');
  }
  if (input.propertyIssues.length === 0) {
    missing.push('Documented condition issues that could support an assessment challenge');
  }
  missing.push('Property condition photos, which are not yet in the file');
  if (input.previousAppeal && input.previousAppealEvidenceAvailable !== true) {
    missing.push('Prior appeal decision or evidence packet');
  }
  if (input.yearsOwned === 'less_than_1' && input.recentPurchasePriceAvailable !== true) {
    missing.push('Recent closing record or purchase price');
  }
  if (!input.additionalNotes.trim() && !input.desiredOutcome.trim()) {
    missing.push('Owner notes that identify what looks wrong with the assessment');
  }

  return missing;
}

function screeningAssumptions(feeDollars: number): string[] {
  return [
    'No independent comparable-sales valuation has been completed yet.',
    'Occupancy, exemption, ownership, and condition answers remain owner statements until verified.',
    'Condition photos are collected after a supported appeal payment and are not treated as already reviewed.',
    `A conservative screen assumes at most a ${Math.round(CONSERVATIVE_APPEAL_REDUCTION * 100)}% reduction in the current annual tax, compared with the $${feeDollars} Case Analysis fee.`,
    'This screen is an AI-assisted intake review, not a certified appraisal, and it does not promise tax savings.',
  ];
}

export function evaluateCaseSaleReadiness(input: CaseSaleReadinessInput): CaseSaleReadiness {
  if (input.serviceType !== 'tax_appeal') {
    return OPEN_SALE;
  }

  const feeCents = input.propertyType
    ? getPriceCents('tax_appeal', input.propertyType, 'auto', input.hasTaxBill)
    : 4900;
  const feeDollars = feeCents / 100;
  const missingEvidence = missingEvidenceFor(input);
  const assumptions = screeningAssumptions(feeDollars);
  const weakEvidence =
    !input.hasTaxBill &&
    input.propertyIssues.length === 0 &&
    !hasRecentPurchaseLead(input);
  const conservativeSavings =
    input.taxAmount != null ? input.taxAmount * CONSERVATIVE_APPEAL_REDUCTION : null;
  const minimalBenefit =
    input.hasTaxBill &&
    input.taxAmount != null &&
    conservativeSavings != null &&
    conservativeSavings < feeDollars;

  if (weakEvidence) {
    return {
      appealSaleAllowed: false,
      valuationSaleAllowed: true,
      reason: 'weak_evidence',
      why: 'The file does not yet contain the assessment notice, a documented condition issue, or a recent purchase record. Resourceful cannot tell whether a tax appeal is worth investigating, so it will not sell a tax-appeal case on this evidence.',
      assumptions,
      missingEvidence,
      nextSteps: [
        'Add the assessment notice or tax bill so the appealed value can be confirmed.',
        'Document condition issues or a recent purchase if those facts exist.',
        'If you only want a property valuation, start the existing Independent Value Workfile from the beginning of intake. That product is separate from a tax appeal.',
      ],
    };
  }

  if (minimalBenefit) {
    return {
      appealSaleAllowed: false,
      valuationSaleAllowed: true,
      reason: 'minimal_benefit',
      why: `A conservative ${Math.round(CONSERVATIVE_APPEAL_REDUCTION * 100)}% reduction of the reported annual tax is about $${Math.round(conservativeSavings ?? 0)}, which is below the $${feeDollars} Case Analysis fee. Paying for a tax-appeal case is unlikely to help on these numbers.`,
      assumptions,
      missingEvidence,
      nextSteps: [
        'Confirm the tax amount on the notice if the entered figure may be incomplete.',
        'Add stronger market or condition evidence if the assessment is materially higher than nearby sales support.',
        'If you only want a property valuation, start the existing Independent Value Workfile from the beginning of intake. That product is separate from a tax appeal.',
      ],
    };
  }

  return {
    ...OPEN_SALE,
    missingEvidence,
    assumptions,
  };
}

export function caseSaleReadinessFromWizard(state: {
  serviceType: ServiceType | null;
  propertyType: PropertyType | null;
  hasTaxBill: boolean;
  taxBillData: { assessedValue: number | null; taxAmount: number | null } | null;
  propertyIssues: string[];
  additionalNotes: string;
  desiredOutcome: string;
  yearsOwned: YearsOwnedRange | '';
  recentPurchasePriceAvailable: boolean | null;
  previousAppeal: boolean | null;
  previousAppealOutcome: string;
  previousAppealEvidenceAvailable: boolean | null;
}): CaseSaleReadiness {
  return evaluateCaseSaleReadiness({
    serviceType: state.serviceType,
    propertyType: state.propertyType,
    hasTaxBill: state.hasTaxBill,
    taxAmount: state.taxBillData?.taxAmount ?? null,
    assessedValue: state.taxBillData?.assessedValue ?? null,
    propertyIssues: state.propertyIssues,
    additionalNotes: state.additionalNotes,
    desiredOutcome: state.desiredOutcome,
    yearsOwned: state.yearsOwned,
    recentPurchasePriceAvailable: state.recentPurchasePriceAvailable,
    previousAppeal: state.previousAppeal,
    previousAppealOutcome: state.previousAppealOutcome,
    previousAppealEvidenceAvailable: state.previousAppealEvidenceAvailable,
  });
}

export function caseSaleReadinessFromReportCreate(input: {
  service_type: ServiceType;
  property_type: PropertyType;
  has_tax_bill?: boolean;
  tax_bill_tax_amount?: number | null;
  tax_bill_assessed_value?: number | null;
  property_issues?: string[];
  additional_notes?: string;
  desired_outcome?: string;
  years_owned_range?: YearsOwnedRange | null;
  recent_purchase_price_available?: boolean | null;
  previous_appeal?: boolean | null;
  previous_appeal_outcome?: string | null;
  previous_appeal_evidence_available?: boolean | null;
}): CaseSaleReadiness {
  return evaluateCaseSaleReadiness({
    serviceType: input.service_type,
    propertyType: input.property_type,
    hasTaxBill: Boolean(input.has_tax_bill),
    taxAmount: input.tax_bill_tax_amount ?? null,
    assessedValue: input.tax_bill_assessed_value ?? null,
    propertyIssues: input.property_issues ?? [],
    additionalNotes: input.additional_notes ?? '',
    desiredOutcome: input.desired_outcome ?? '',
    yearsOwned: input.years_owned_range ?? '',
    recentPurchasePriceAvailable: input.recent_purchase_price_available ?? null,
    previousAppeal: input.previous_appeal ?? null,
    previousAppealOutcome: input.previous_appeal_outcome ?? '',
    previousAppealEvidenceAvailable: input.previous_appeal_evidence_available ?? null,
  });
}
