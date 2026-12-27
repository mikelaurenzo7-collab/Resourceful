import { resolveAssignmentKind } from '@/lib/assignments/routing';
import {
  getCustomerStatusMessage,
  isEvidenceInsufficient,
} from '@/lib/dashboard/report-status';
import { resolvePipelineStageIndex } from '@/lib/dashboard/pipeline-progress';
import { isFinalAppealOutcome } from '@/lib/outcomes/lifecycle';
import { evaluateJourneyC } from '@/lib/jurisdiction/journey-c';
import type { VerificationTask } from '@/lib/jurisdiction/verification-task';
import { buildCaseDeadline } from './deadline';
import {
  hasClaimedFiling,
  hasDurableFilingProof,
  hasFilingAcceptance,
  hasReceiptRecorded,
  hasUploadRecorded,
  isAuthorizationRequiredStatus,
  isPacketReadyStatus,
  isRejectedFilingStatus,
  normalizeFilingStatus,
  resolveConfirmationNumber,
  resolveFilingProofState,
  resolveTrackingNumber,
} from './filing-proof';
import { parsePipelineStageNumber } from './pipeline-stage';
import {
  CASE_WORKFILE_LABEL,
  type CaseCountyRuleInput,
  type CaseFilingView,
  type CaseNextAction,
  type CaseReportInput,
  type CaseTimelineStep,
  type CaseTimelineStepId,
  type CaseTimelineStepStatus,
  type CaseView,
  type CaseViewInput,
} from './types';

const PRE_DELIVERY_STATUSES = new Set([
  'intake',
  'paid',
  'data_pull',
  'photo_pending',
  'processing',
  'pending_approval',
  'approved',
  'delivering',
]);

function reportHref(reportId: string): string {
  return `/report/${reportId}`;
}

function isTaxAppealCase(report: CaseReportInput): boolean {
  return resolveAssignmentKind(report.service_type, report.desired_outcome) === 'tax_appeal';
}

function hearingRequired(countyRule: CaseCountyRuleInput | null | undefined): boolean {
  return countyRule?.hearing_typically_required !== false;
}

function markTimeline(
  steps: Array<Omit<CaseTimelineStep, 'status'> & { complete: boolean; skipped?: boolean; blocked?: boolean }>
): CaseTimelineStep[] {
  let currentAssigned = false;

  return steps.map((step) => {
    let status: CaseTimelineStepStatus;
    if (step.skipped) {
      status = 'skipped';
    } else if (step.complete) {
      status = 'complete';
    } else if (step.blocked) {
      status = 'blocked';
      currentAssigned = true;
    } else if (!currentAssigned) {
      status = 'current';
      currentAssigned = true;
    } else {
      status = 'upcoming';
    }

    return {
      id: step.id,
      title: step.title,
      description: step.description,
      status,
      occurredAt: step.occurredAt,
    };
  });
}

function step(
  id: CaseTimelineStepId,
  title: string,
  description: string,
  complete: boolean,
  occurredAt: string | null,
  extras?: { skipped?: boolean; blocked?: boolean }
): Omit<CaseTimelineStep, 'status'> & { complete: boolean; skipped?: boolean; blocked?: boolean } {
  return { id, title, description, complete, occurredAt, ...extras };
}

function buildTimeline(input: {
  report: CaseReportInput;
  taxAppeal: boolean;
  filing: CaseFilingView;
  countyRule: CaseCountyRuleInput | null | undefined;
}): CaseTimelineStep[] {
  const { report, taxAppeal, filing, countyRule } = input;
  const status = report.status;
  const delivered = status === 'delivered';
  const failed = status === 'failed';
  const rejected = status === 'rejected';
  const lastStage = parsePipelineStageNumber(report.pipeline_last_completed_stage);
  const evidenceFailed = failed && isEvidenceInsufficient(report.pipeline_error_log);
  const paymentComplete = status !== 'intake';
  const pastEvidence =
    delivered ||
    rejected ||
    status === 'pending_approval' ||
    status === 'approved' ||
    status === 'delivering' ||
    status === 'photo_pending' ||
    status === 'processing';
  const evidenceComplete = pastEvidence || ((failed || rejected) && lastStage != null && lastStage >= 1);
  const photosSkipped = report.photos_skipped;
  const pastPhotos =
    delivered ||
    rejected ||
    status === 'pending_approval' ||
    status === 'approved' ||
    status === 'delivering' ||
    status === 'processing';
  const photosComplete =
    photosSkipped || pastPhotos || ((failed || rejected) && lastStage != null && lastStage >= 4);
  const analysisComplete =
    delivered ||
    rejected ||
    status === 'pending_approval' ||
    status === 'approved' ||
    status === 'delivering' ||
    ((failed || rejected) && lastStage != null && lastStage >= 7);
  const reviewComplete = delivered || status === 'approved' || status === 'delivering';
  const packetComplete =
    filing.proofState === 'packet_ready' ||
    filing.proofState === 'authorization_required' ||
    filing.claimedFiled ||
    filing.provenFiled;
  const hearingSkipped = taxAppeal && !hearingRequired(countyRule);
  const hearingComplete =
    filing.provenFiled &&
    (report.filing_status === 'hearing_scheduled' ||
      report.filing_status === 'decision_pending' ||
      report.filing_status === 'closed' ||
      isFinalAppealOutcome(report.appeal_outcome) ||
      hearingSkipped);
  const decisionComplete =
    isFinalAppealOutcome(report.appeal_outcome) || report.filing_status === 'closed';

  const blockedStep: CaseTimelineStepId | null = !(failed || rejected)
    ? null
    : evidenceFailed || !evidenceComplete
      ? 'evidence'
      : !photosComplete && !photosSkipped
        ? 'photos'
        : !analysisComplete
          ? 'analysis'
          : 'quality_review';

  const steps = [
    step(
      'intake',
      'Case opened',
      'The property and assignment are on file.',
      true,
      report.created_at
    ),
    step(
      'payment',
      paymentComplete ? 'Payment received' : 'Payment not collected',
      paymentComplete
        ? 'Checkout is complete and the case can move into evidence collection.'
        : 'Checkout stays closed. No payment is collected until the filing window, ownership, and authority are verified.',
      paymentComplete,
      paymentComplete ? report.pipeline_started_at ?? report.created_at : null
    ),
    step(
      'evidence',
      'Evidence collected',
      evidenceFailed
        ? 'The available records did not support a defensible value conclusion.'
        : 'Property records, assessment data, and market evidence are gathered for the workfile.',
      evidenceComplete && !evidenceFailed,
      evidenceComplete ? report.pipeline_started_at : null,
      { blocked: blockedStep === 'evidence' }
    ),
    step(
      'photos',
      'Photos reviewed',
      photosSkipped
        ? 'Photo evidence was skipped for this assignment.'
        : 'Owner photographs are organized into condition evidence.',
      photosComplete,
      photosComplete ? report.pipeline_started_at : null,
      { skipped: photosSkipped, blocked: blockedStep === 'photos' }
    ),
    step(
      'analysis',
      CASE_WORKFILE_LABEL,
      'The workfile is an AI-assisted valuation analysis, not a certified appraisal.',
      analysisComplete,
      analysisComplete ? report.pipeline_completed_at : null,
      { blocked: blockedStep === 'analysis' }
    ),
    step(
      'quality_review',
      'Quality review',
      rejected
        ? 'Quality review identified items that must be corrected before delivery.'
        : 'Evidence, valuation, and filing guidance are reviewed before delivery.',
      reviewComplete,
      reviewComplete ? report.approved_at : null,
      { blocked: blockedStep === 'quality_review' }
    ),
    step(
      'delivery',
      'Analysis delivered',
      'The reviewed analysis is available in the case file. Delivery is not a filing.',
      delivered,
      report.delivered_at
    ),
  ];

  if (!taxAppeal) {
    return markTimeline(steps);
  }

  steps.push(
    step(
      'filing_packet',
      'Filing packet',
      filing.proofState === 'authorization_required'
        ? 'Representation authority is unverified. The owner can still file in their own name.'
        : 'A prepared packet is ready for the owner to review. A packet marked ready is not filed.',
      delivered && packetComplete,
      delivered && packetComplete ? report.delivered_at : null
    ),
    step(
      'filing',
      'Appeal filed',
      filing.proofState === 'rejected'
        ? 'The filing was rejected and needs correction. It is not accepted. An upload alone does not prove acceptance.'
        : filing.accepted
          ? 'Durable acceptance proof is on record.'
          : filing.provenFiled
            ? 'Durable filing proof is on record. Acceptance is a separate authority decision.'
            : filing.claimedFiled
              ? 'A filing date and method were recorded. The appeal is not treated as filed until a confirmation number or receipt is saved.'
              : 'Filing is complete only after confirmation, a receipt, or certified-mail tracking is recorded.',
      filing.provenFiled && filing.proofState !== 'rejected',
      filing.provenFiled ? filing.filedAt : null
    ),
    step(
      'hearing',
      'Hearing',
      hearingSkipped
        ? 'County rules do not typically require a hearing for this appeal.'
        : 'Prepare for the hearing after durable filing proof is recorded.',
      Boolean(hearingComplete),
      hearingComplete ? report.outcome_reported_at : null,
      { skipped: hearingSkipped }
    ),
    step(
      'decision',
      'Decision',
      decisionComplete
        ? 'The appeal decision is recorded on the case.'
        : 'Record the authority decision, requested value, and any savings.',
      decisionComplete,
      decisionComplete ? report.outcome_reported_at : null
    )
  );

  return markTimeline(steps);
}

function action(
  kind: CaseNextAction['kind'],
  title: string,
  description: string,
  href: string | null,
  blocking: boolean
): CaseNextAction {
  return { kind, title, description, href, blocking };
}

/** Short status-strip answer. The longer next-action description stays on the next-action card. */
export function happensNextLabel(kind: CaseNextAction['kind']): string {
  switch (kind) {
    case 'complete_intake':
      return 'Evidence collection';
    case 'add_photos':
      return 'Workfile with photos';
    case 'add_evidence':
      return 'Analysis resumes';
    case 'wait_for_analysis':
      return 'Quality review';
    case 'wait_for_review':
      return 'Analysis delivery';
    case 'wait_for_support':
      return 'Support follow-up';
    case 'review_analysis':
      return 'Use the reviewed figures';
    case 'verify_deadline':
      return 'Confirm the county date';
    case 'window_closed':
      return 'No deadline promised';
    case 'counsel_review':
      return 'Qualified counsel review';
    case 'verify_authority':
      return 'File in your own name';
    case 'correct_filing':
      return 'Correct and resubmit';
    case 'file_appeal':
      return 'Record confirmation or a receipt';
    case 'record_filing_proof':
      return 'Hearing or decision';
    case 'prepare_for_hearing':
      return 'Hearing, then decision';
    case 'record_decision':
      return 'Case closes';
    case 'none':
      return 'No further action';
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

function buildNextAction(input: {
  report: CaseReportInput;
  taxAppeal: boolean;
  filing: CaseFilingView;
  deadlineRequiresVerification: boolean;
  countyRule: CaseCountyRuleInput | null | undefined;
  journeyKind: ReturnType<typeof evaluateJourneyC>['kind'];
}): CaseNextAction {
  const { report, taxAppeal, filing, deadlineRequiresVerification, countyRule, journeyKind } = input;
  const href = reportHref(report.id);
  const statusMessage = getCustomerStatusMessage(report.status, report.pipeline_error_log);

  if (taxAppeal && journeyKind === 'closed_window') {
    return action(
      'window_closed',
      'Township window closed',
      'This township filing window is closed. Resourceful will not promise a filing deadline. Checkout stays closed and no payment is collected.',
      href,
      true
    );
  }

  if (taxAppeal && journeyKind === 'entity_owner') {
    return action(
      'counsel_review',
      'Route for qualified counsel review',
      'Board of Review individual-owner self-filing is not offered for an entity owner. A licensed attorney must review this case. Checkout stays closed.',
      href,
      true
    );
  }

  switch (report.status) {
    case 'intake':
      return action(
        'complete_intake',
        'Finish opening this case',
        'Complete the remaining intake steps so evidence collection can start.',
        '/start',
        true
      );
    case 'paid':
    case 'data_pull':
    case 'processing':
      return action(
        'wait_for_analysis',
        statusMessage.title,
        statusMessage.description,
        href,
        false
      );
    case 'photo_pending':
      return action(
        'add_photos',
        'Add property photos',
        'Submit photographs so condition evidence can be reviewed with the workfile.',
        '/start/photos',
        true
      );
    case 'pending_approval':
    case 'approved':
    case 'delivering':
      return action(
        'wait_for_review',
        statusMessage.title,
        statusMessage.description,
        href,
        false
      );
    case 'rejected':
      return action(
        'wait_for_review',
        statusMessage.title,
        statusMessage.description,
        href,
        true
      );
    case 'failed':
      if (isEvidenceInsufficient(report.pipeline_error_log)) {
        return action(
          'add_evidence',
          'Add the missing evidence',
          statusMessage.description,
          href,
          true
        );
      }
      return action(
        'wait_for_support',
        statusMessage.title,
        statusMessage.description,
        href,
        true
      );
    case 'delivered':
      break;
    default: {
      const exhaustive: never = report.status;
      return exhaustive;
    }
  }

  if (!taxAppeal) {
    return action(
      'review_analysis',
      'Review the valuation analysis',
      `The delivered workfile is an ${CASE_WORKFILE_LABEL}. Review it before using the figures.`,
      href,
      false
    );
  }

  if (isFinalAppealOutcome(report.appeal_outcome) || report.filing_status === 'closed') {
    return action(
      'none',
      'Case closed',
      'The appeal decision is recorded. No further customer action is required on this case.',
      href,
      false
    );
  }

  if (filing.proofState === 'rejected' || isRejectedFilingStatus(report.filing_status)) {
    return action(
      'correct_filing',
      'Correct the rejected filing',
      'This filing is rejected, not accepted. An upload alone does not prove acceptance. Correct the packet and wait for durable acceptance proof.',
      href,
      true
    );
  }

  if (filing.proofState === 'claimed_without_proof') {
    return action(
      'record_filing_proof',
      'Record filing confirmation or a receipt',
      'A filing date and method do not equal a filed appeal. Save a confirmation number, receipt, or certified-mail tracking event.',
      href,
      true
    );
  }

  if (filing.provenFiled) {
    if (
      report.filing_status === 'hearing_scheduled' ||
      report.filing_status === 'decision_pending' ||
      report.appeal_outcome === 'pending'
    ) {
      return action(
        'record_decision',
        'Record the appeal decision',
        'Save the authority decision, granted value, and any tax savings.',
        href,
        true
      );
    }

    if (hearingRequired(countyRule)) {
      const board = countyRule?.appeal_board_name ?? 'the appeal board';
      return action(
        'prepare_for_hearing',
        'Prepare for the hearing',
        `Durable filing proof is on record. Prepare evidence for ${board}.`,
        href,
        false
      );
    }

    return action(
      'record_decision',
      'Watch for the appeal decision',
      'Durable filing proof is on record. Record the decision when the authority issues it.',
      href,
      false
    );
  }

  if (deadlineRequiresVerification) {
    return action(
      'verify_deadline',
      'Verify the appeal deadline',
      'The filing deadline is unknown or unverified. Confirm the current county deadline before filing.',
      href,
      true
    );
  }

  if (isAuthorizationRequiredStatus(report.filing_status) || filing.proofState === 'authorization_required') {
    return action(
      'verify_authority',
      'Confirm who may file this appeal',
      'Representation authority is unverified. File in your own name unless eligibility, the county form, and an executed authorization are confirmed.',
      href,
      true
    );
  }

  if (isPacketReadyStatus(report.filing_status) || filing.proofState === 'packet_ready') {
    const form = countyRule?.appeal_form_name ? ` using ${countyRule.appeal_form_name}` : '';
    return action(
      'file_appeal',
      'File the appeal',
      `The filing packet is ready${form}. A packet marked ready is not filed. Submit through the county-approved channel, then record confirmation or a receipt.`,
      href,
      true
    );
  }

  return action(
    'file_appeal',
    'Review the analysis and file the appeal',
    `Review the ${CASE_WORKFILE_LABEL}, then file in your own name. Filing is complete only after confirmation or a receipt is recorded.`,
    href,
    true
  );
}

function buildFilingView(input: CaseViewInput, taxAppeal: boolean): CaseFilingView {
  const confirmationNumber = resolveConfirmationNumber(input);
  const trackingNumber = resolveTrackingNumber(input.filingProof);
  const receiptRecorded = hasReceiptRecorded(input.filingProof);
  const uploadRecorded = hasUploadRecorded(input.filingProof);
  const rejected = isRejectedFilingStatus(input.report.filing_status);
  const provenFiled = taxAppeal && !rejected && hasDurableFilingProof(input);
  const claimedFiled = taxAppeal && hasClaimedFiling(input.report);
  const accepted = taxAppeal && hasFilingAcceptance({
    filingProof: input.filingProof,
    formSubmission: input.formSubmission,
    filingStatus: input.report.filing_status,
  });

  return {
    status: normalizeFilingStatus(input.report.filing_status),
    claimedFiled,
    provenFiled,
    proofState: resolveFilingProofState({
      serviceType: taxAppeal ? 'tax_appeal' : input.report.service_type,
      report: input.report,
      provenFiled,
    }),
    filedAt: input.report.filed_at,
    filingMethod: input.report.filing_method,
    confirmationNumber,
    trackingNumber,
    receiptRecorded,
    uploadRecorded,
    accepted,
  };
}

function collectVerificationTasks(
  input: CaseViewInput,
  deadlineRequiresVerification: boolean
): { journey: ReturnType<typeof evaluateJourneyC>; tasks: VerificationTask[] } {
  const taxAppeal = input.report.service_type === 'tax_appeal';
  const journey = taxAppeal
    ? evaluateJourneyC({
        countyFips: input.jurisdiction?.countyFips ?? input.countyRule?.county_fips,
        countyName: input.jurisdiction?.countyName,
        township: input.jurisdiction?.township,
        forumId: input.jurisdiction?.forumId,
        ownershipKind: input.jurisdiction?.ownershipKind,
        filingStatus: input.report.filing_status,
        uploadRecorded: hasUploadRecorded(input.filingProof),
        confirmationNumber: resolveConfirmationNumber(input),
        trackingNumber: resolveTrackingNumber(input.filingProof),
        assignedOperator: input.jurisdiction?.assignedOperator,
        sourceVerified: input.jurisdiction?.sourceVerified,
      })
    : { kind: 'none' as const, checkoutAllowed: true, verificationTasks: [] };

  const tasks = [...journey.verificationTasks];
  if (deadlineRequiresVerification && !tasks.some((task) => task.topic === 'deadline')) {
    tasks.push({
      id: 'verify-deadline',
      topic: 'deadline',
      title: 'Verify the appeal deadline',
      detail: 'The filing deadline is unknown or unverified. Confirm the current county deadline before filing.',
      owner: input.jurisdiction?.assignedOperator?.trim() || null,
      urgency: 'critical',
      followUp: 'Confirm the official deadline before any filing date is promised.',
    });
  }
  return { journey, tasks };
}

/**
 * Map an existing report row, filing status, county rules, and pipeline status
 * into one customer timeline and one next action.
 */
export function buildCaseView(input: CaseViewInput): CaseView {
  const taxAppeal = isTaxAppealCase(input.report);
  const filing = buildFilingView(input, taxAppeal);
  let deadline = taxAppeal ? buildCaseDeadline(input.countyRule) : null;
  const { journey, tasks } = collectVerificationTasks(
    input,
    Boolean(deadline?.requiresVerification)
  );

  if (journey.kind === 'closed_window') {
    deadline = {
      date: null,
      daysRemaining: null,
      confidence: 'unknown',
      source: 'unknown',
      urgencyLevel: 'critical',
      displayText: journey.message,
      requiresVerification: true,
    };
  }

  const pipelineStageIndex = resolvePipelineStageIndex(
    input.report.status,
    parsePipelineStageNumber(input.report.pipeline_last_completed_stage)
  );

  return {
    reportId: input.report.id,
    serviceType: input.report.service_type,
    propertyAddress: input.report.property_address,
    reportStatus: input.report.status,
    pipelineStageIndex,
    workfileLabel: CASE_WORKFILE_LABEL,
    timeline: buildTimeline({
      report: input.report,
      taxAppeal,
      filing,
      countyRule: input.countyRule,
    }),
    nextAction: buildNextAction({
      report: input.report,
      taxAppeal,
      filing,
      deadlineRequiresVerification: Boolean(deadline?.requiresVerification),
      countyRule: input.countyRule,
      journeyKind: journey.kind,
    }),
    deadline,
    filing,
    outcome: {
      appealOutcome: input.report.appeal_outcome,
      reportedAt: input.report.outcome_reported_at,
      savingsCents: input.report.actual_savings_cents,
    },
    verificationTasks: tasks,
  };
}

export function isPreDeliveryStatus(status: CaseReportInput['status']): boolean {
  return PRE_DELIVERY_STATUSES.has(status);
}
