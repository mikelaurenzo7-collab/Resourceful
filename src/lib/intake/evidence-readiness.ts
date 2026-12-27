import type { PropertyType, ServiceType } from '@/types/database';
import {
  isIncomeLikeProperty,
  parseOptionalPercent,
  type IntakeOwnerStatementInput,
} from '@/lib/intake/owner-statements';

export type EvidenceReadinessLevel = 'required' | 'recommended' | 'optional';
export type EvidenceReadinessStatus = 'ready' | 'missing' | 'later';

export interface EvidenceReadinessItem {
  id: string;
  level: EvidenceReadinessLevel;
  status: EvidenceReadinessStatus;
  label: string;
  why: string;
}

export interface EvidenceReadinessInput extends IntakeOwnerStatementInput {
  addressLine1: string | null;
  hasTaxBill: boolean;
  propertyIssues: string[];
  additionalNotes: string;
  desiredOutcome: string;
}

export interface EvidenceReadinessReview {
  required: EvidenceReadinessItem[];
  recommended: EvidenceReadinessItem[];
  optional: EvidenceReadinessItem[];
  blockingMissing: EvidenceReadinessItem[];
}

function item(
  id: string,
  level: EvidenceReadinessLevel,
  status: EvidenceReadinessStatus,
  label: string,
  why: string,
): EvidenceReadinessItem {
  return { id, level, status, label, why };
}

export function buildEvidenceReadiness(input: EvidenceReadinessInput): EvidenceReadinessReview {
  const required: EvidenceReadinessItem[] = [];
  const recommended: EvidenceReadinessItem[] = [];
  const optional: EvidenceReadinessItem[] = [];
  const isTaxAppeal = input.serviceType === 'tax_appeal';
  const isResidential = input.propertyType === 'residential';
  const incomeLike = isIncomeLikeProperty(input.propertyType);

  required.push(item(
    'property_identity',
    'required',
    input.addressLine1 && input.propertyType && input.serviceType ? 'ready' : 'missing',
    'Property address, type, and service',
    'Checkout and jurisdiction screening cannot proceed without a verified property identity.',
  ));

  if (isTaxAppeal) {
    required.push(item(
      'owner_occupancy',
      'required',
      input.ownerOccupied === null ? 'missing' : 'ready',
      'Owner occupancy statement',
      'Occupancy affects exemptions, income evidence, and which documents a reviewer should request. This remains an owner statement until verified.',
    ));
    required.push(item(
      'years_owned',
      'required',
      input.yearsOwned ? 'ready' : 'missing',
      'Ownership duration',
      'Recent purchases can support a sale-price comparison; long ownership usually needs other market evidence.',
    ));
    required.push(item(
      'previous_appeal',
      'required',
      input.previousAppeal === null ? 'missing' : 'ready',
      'Prior appeal status',
      'A prior appeal changes the requested-document checklist and prevents treating last year’s outcome as a new fact.',
    ));

    if (input.previousAppeal) {
      required.push(item(
        'previous_appeal_year',
        'required',
        /^\d{4}$/.test(input.previousAppealYear.trim()) && input.previousAppealOutcome ? 'ready' : 'missing',
        'Prior appeal year and outcome',
        'Reviewers need the year and reported outcome before requesting the decision notice or treating the prior case as closed.',
      ));
    }

    if (isResidential && input.ownerOccupied) {
      required.push(item(
        'homestead_statement',
        'required',
        input.homesteadExemptionClaimed === null ? 'missing' : 'ready',
        'Homestead or exemption statement',
        'Owner-occupied residential appeals often turn on exemption records. The statement stays labeled as owner-reported.',
      ));
    }

    if (input.yearsOwned === 'less_than_1') {
      required.push(item(
        'recent_purchase_statement',
        'required',
        input.recentPurchasePriceAvailable === null ? 'missing' : 'ready',
        'Recent purchase-price availability',
        'A recent arm’s-length sale can be strong evidence, but only if the owner can later provide the closing record.',
      ));
    }

    if (incomeLike) {
      const occupancy = parseOptionalPercent(input.occupancyPct);
      const vacancy = parseOptionalPercent(input.vacancyPct);
      required.push(item(
        'commercial_occupancy',
        'required',
        occupancy === null && vacancy === null ? 'missing' : 'ready',
        'Occupancy or vacancy percentage',
        'Income-property occupancy is stored as an owner statement. High vacancy can later trigger an as-is versus stabilized review.',
      ));
    }
  }

  recommended.push(item(
    'tax_bill',
    'recommended',
    input.hasTaxBill ? 'ready' : 'missing',
    'Assessment notice or tax bill',
    'The bill confirms the appealed value, tax year, and parcel identifier before analysis starts.',
  ));

  recommended.push(item(
    'condition_photos',
    'recommended',
    'later',
    'Property condition photos',
    'Photos are collected after payment. They document visible condition that public records usually omit.',
  ));

  if (input.propertyIssues.length > 0) {
    recommended.push(item(
      'issue_photos',
      'recommended',
      'later',
      'Photos of the selected property issues',
      'Each selected issue becomes an evidence lead. Photographs after checkout help reviewers decide what is supportable.',
    ));
  }

  if (isTaxAppeal && input.previousAppeal) {
    recommended.push(item(
      'prior_appeal_documents',
      'recommended',
      input.previousAppealEvidenceAvailable === true ? 'ready' : 'missing',
      'Prior appeal decision or evidence packet',
      'Prior filings, board decisions, and leftover comps keep the new case from repeating unsupported claims.',
    ));
  }

  if (isTaxAppeal && isResidential && input.ownerOccupied === false) {
    recommended.push(item(
      'residential_lease',
      'recommended',
      input.leaseEvidenceAvailable === true ? 'ready' : 'missing',
      'Lease or rent evidence',
      'A non-owner-occupied house may need rent, vacancy, or lease records if income evidence becomes relevant.',
    ));
  }

  if (isTaxAppeal && incomeLike) {
    recommended.push(item(
      'rent_roll',
      'recommended',
      input.rentRollAvailable === true || input.leaseEvidenceAvailable === true ? 'ready' : 'missing',
      'Rent roll or lease roster',
      'Occupancy percentages stay owner-reported until a rent roll, leases, or public records corroborate them.',
    ));
  }

  if (isTaxAppeal && input.yearsOwned === 'less_than_1' && input.recentPurchasePriceAvailable) {
    recommended.push(item(
      'closing_statement',
      'recommended',
      'later',
      'Closing statement or deed consideration',
      'If a recent purchase price is available, the closing record should be uploaded with the rest of the case evidence.',
    ));
  }

  optional.push(item(
    'additional_notes',
    'optional',
    input.additionalNotes.trim() || input.desiredOutcome.trim() ? 'ready' : 'missing',
    'Owner notes and decision context',
    'Freeform notes are leads only. They do not replace structured occupancy, ownership, or appeal answers.',
  ));

  optional.push(item(
    'repair_estimates',
    'optional',
    'later',
    'Repair estimates or inspection reports',
    'Third-party estimates can corroborate condition claims after checkout. They are not required to start the analysis.',
  ));

  if (input.retrospectiveConditionEvidenceAvailable) {
    optional.push(item(
      'retrospective_condition',
      'optional',
      'ready',
      'Dated condition evidence',
      'Retrospective assignments need dated photographs or records. This flag is an owner statement about availability.',
    ));
  }

  const blockingMissing = required.filter((entry) => entry.status === 'missing');

  return { required, recommended, optional, blockingMissing };
}

export function serializeEvidenceReadiness(review: EvidenceReadinessReview): Record<string, unknown> {
  return {
    required: review.required,
    recommended: review.recommended,
    optional: review.optional,
    blocking_missing_ids: review.blockingMissing.map((entry) => entry.id),
    source_type: 'owner_statement',
    verification_state: 'unverified',
  };
}

export function propertyTypeNeedsOccupancyFollowUp(propertyType: PropertyType | null, serviceType: ServiceType | null): boolean {
  return serviceType === 'tax_appeal' && (propertyType === 'residential' || isIncomeLikeProperty(propertyType));
}
