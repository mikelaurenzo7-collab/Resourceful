import {
  COOK_COUNTY_FIPS,
  evaluateCookForumCheckout,
  resolveCookDeadlinePromise,
  type CookForumId,
} from '@/lib/jurisdiction/cook-county-forums';
import {
  buildVerificationTask,
  type VerificationTask,
} from '@/lib/jurisdiction/verification-task';

export type OwnershipKind = 'individual' | 'entity' | 'unknown';

export interface JourneyCInput {
  countyFips?: string | null;
  countyName?: string | null;
  township?: string | null;
  forumId?: CookForumId | null;
  ownershipKind?: OwnershipKind | null;
  filingStatus?: string | null;
  uploadRecorded?: boolean;
  confirmationNumber?: string | null;
  trackingNumber?: string | null;
  assignedOperator?: string | null;
  sourceVerified?: boolean;
  now?: Date;
}

export interface JourneyCClosedWindowState {
  kind: 'closed_window';
  checkoutAllowed: false;
  deadlinePromiseAllowed: false;
  township: string;
  forumId: CookForumId;
  closeDate: string | null;
  headline: string;
  message: string;
  verificationTasks: VerificationTask[];
}

export interface JourneyCEntityOwnerState {
  kind: 'entity_owner';
  checkoutAllowed: false;
  individualOwnerSelfFilingOffered: false;
  counselReviewRequired: true;
  headline: string;
  message: string;
  verificationTasks: VerificationTask[];
}

export interface JourneyCRejectedFilingState {
  kind: 'rejected_filing';
  checkoutAllowed: false;
  filingStatus: 'rejected';
  accepted: false;
  uploadProvesAcceptance: false;
  headline: string;
  message: string;
  verificationTasks: VerificationTask[];
}

export type JourneyCState =
  | JourneyCClosedWindowState
  | JourneyCEntityOwnerState
  | JourneyCRejectedFilingState
  | {
      kind: 'none';
      checkoutAllowed: false | true;
      verificationTasks: VerificationTask[];
    };

function isCookCounty(input: JourneyCInput): boolean {
  if (input.countyFips === COOK_COUNTY_FIPS) return true;
  return Boolean(input.countyName && /cook/i.test(input.countyName));
}

function operator(input: JourneyCInput): string | null {
  const value = input.assignedOperator?.trim() ?? '';
  return value.length > 0 ? value : null;
}

function deadlineTask(input: JourneyCInput, detail: string): VerificationTask {
  return buildVerificationTask({
    id: 'verify-deadline',
    topic: 'deadline',
    title: 'Verify the township filing window',
    detail,
    owner: operator(input),
    urgency: 'critical',
    followUp: 'Confirm the official township open and close dates before any deadline is promised.',
  });
}

function ownershipTask(input: JourneyCInput, detail: string): VerificationTask {
  return buildVerificationTask({
    id: 'verify-ownership',
    topic: 'ownership',
    title: 'Verify who owns the property',
    detail,
    owner: operator(input),
    urgency: 'high',
    followUp: 'Confirm whether the owner is an individual or an entity before offering a filing path.',
  });
}

function authorityTask(input: JourneyCInput, detail: string): VerificationTask {
  return buildVerificationTask({
    id: 'verify-filing-authority',
    topic: 'filing_authority',
    title: 'Route for qualified counsel review',
    detail,
    owner: operator(input),
    urgency: 'high',
    followUp: 'A licensed attorney must review Board of Review filing for an entity owner. Checkout stays closed.',
  });
}

function sourceTask(input: JourneyCInput, detail: string): VerificationTask {
  return buildVerificationTask({
    id: 'verify-source',
    topic: 'source',
    title: 'Verify the filing-rule source',
    detail,
    owner: operator(input),
    urgency: 'high',
    followUp: 'A named reviewer must sign the forum record. Do not invent a reviewer name.',
  });
}

function correctionTask(input: JourneyCInput): VerificationTask {
  return buildVerificationTask({
    id: 'correct-rejected-filing',
    topic: 'filing_correction',
    title: 'Correct the rejected filing',
    detail:
      'The filing was rejected and needs correction. An upload alone does not prove the authority accepted it.',
    owner: operator(input),
    urgency: 'critical',
    followUp: 'Record the rejection notice, correct the packet, and wait for durable acceptance proof.',
  });
}

export function isRejectedFilingStatus(status: string | null | undefined): boolean {
  return status === 'rejected';
}

export function uploadAloneProvesAcceptance(_uploadRecorded: boolean | undefined): false {
  return false;
}

export function evaluateJourneyC(input: JourneyCInput): JourneyCState {
  const assignedTasks: VerificationTask[] = [];
  const cook = isCookCounty(input);
  const ownership = input.ownershipKind ?? 'unknown';
  const forumId = input.forumId ?? (cook ? 'cook_board_individual_owner' : null);

  if (isRejectedFilingStatus(input.filingStatus)) {
    return {
      kind: 'rejected_filing',
      checkoutAllowed: false,
      filingStatus: 'rejected',
      accepted: false,
      uploadProvesAcceptance: false,
      headline: 'Filing rejected — correction required',
      message:
        'This filing is rejected, not accepted. An upload alone does not prove the authority accepted the appeal. Correct the packet and wait for durable acceptance proof.',
      verificationTasks: [correctionTask(input)],
    };
  }

  if (cook && ownership === 'entity' && forumId === 'cook_board_individual_owner') {
    return {
      kind: 'entity_owner',
      checkoutAllowed: false,
      individualOwnerSelfFilingOffered: false,
      counselReviewRequired: true,
      headline: 'Entity owner needs counsel review',
      message:
        'Cook County Board of Review individual-owner self-filing is not offered for an entity owner. Only licensed attorneys and individual taxpayers representing themselves may practice before the Board. This case is routed for qualified counsel review. Checkout stays closed.',
      verificationTasks: [
        authorityTask(
          input,
          'Entity-owned property requires an attorney at the Board of Review. Individual-owner self-filing is not available.',
        ),
        sourceTask(
          input,
          'No named reviewer has signed the Board of Review forum record.',
        ),
      ],
    };
  }

  if (cook) {
    const township = input.township?.trim() || '';
    const deadlineForum = input.forumId ?? 'cook_assessor_smartfile';
    const deadline = township
      ? resolveCookDeadlinePromise({
          forumId: deadlineForum,
          township,
        })
      : {
          allowed: false,
          forumId: deadlineForum,
          township: 'unknown',
          status: 'unknown_township' as const,
          closeDate: null,
          message:
            'The Cook County township is unverified. Resourceful will not promise a filing deadline.',
        };
    const checkout = evaluateCookForumCheckout(input.now);

    if (!deadline.allowed) {
      assignedTasks.push(
        deadlineTask(input, deadline.message),
        sourceTask(input, 'Cook County forum rules have no named reviewer, and the closing time zone is unverified.'),
      );
      if (ownership === 'unknown') {
        assignedTasks.push(
          ownershipTask(input, 'Ownership status is unverified. Entity owners cannot use Board individual-owner self-filing.'),
        );
      }

      return {
        kind: 'closed_window',
        checkoutAllowed: false,
        deadlinePromiseAllowed: false,
        township: deadline.township,
        forumId: deadline.forumId,
        closeDate: deadline.closeDate,
        headline: 'Township window closed',
        message: `${deadline.message} Checkout stays closed. ${checkout.message}`,
        verificationTasks: assignedTasks,
      };
    }
  }

  if (ownership === 'unknown') {
    assignedTasks.push(
      ownershipTask(input, 'Ownership status is unverified. Resourceful will not guess whether individual-owner self-filing is allowed.'),
    );
  }
  if (input.sourceVerified === false) {
    assignedTasks.push(sourceTask(input, 'The filing-rule source is unverified.'));
  }

  return {
    kind: 'none',
    checkoutAllowed: cook ? false : true,
    verificationTasks: assignedTasks,
  };
}

export function journeyCBlocksCheckout(input: JourneyCInput): boolean {
  const state = evaluateJourneyC(input);
  return state.checkoutAllowed === false && (state.kind !== 'none' || isCookCounty(input));
}
