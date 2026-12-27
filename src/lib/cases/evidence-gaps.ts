import { isEvidenceInsufficient } from '@/lib/dashboard/report-status';
import type { CaseView } from './types';

export type EvidenceGapSeverity = 'required' | 'recommended';

export interface EvidenceGap {
  id: string;
  title: string;
  detail: string;
  severity: EvidenceGapSeverity;
}

export interface EvidenceGapInput {
  caseView: CaseView;
  photosSkipped: boolean;
  photoCount: number;
  hasTaxBill: boolean;
  pipelineErrorLog?: Record<string, unknown> | null;
  requiredDocuments?: string[] | null;
}

/**
 * Customer-facing evidence still needed for the current case.
 * Unknown or missing records become verification tasks rather than guesses.
 */
export function buildEvidenceGaps(input: EvidenceGapInput): EvidenceGap[] {
  const gaps: EvidenceGap[] = [];
  const { caseView } = input;
  const delivered = caseView.reportStatus === 'delivered';
  const taxAppeal = caseView.filing.proofState !== 'not_applicable';

  if (caseView.nextAction.kind === 'add_photos' || (!input.photosSkipped && input.photoCount === 0 && !delivered)) {
    gaps.push({
      id: 'photos',
      title: 'Property photos',
      detail: 'Add photographs so condition evidence can be reviewed with the workfile.',
      severity: caseView.nextAction.kind === 'add_photos' ? 'required' : 'recommended',
    });
  }

  if (
    caseView.nextAction.kind === 'add_evidence' ||
    (caseView.reportStatus === 'failed' && isEvidenceInsufficient(input.pipelineErrorLog))
  ) {
    gaps.push({
      id: 'supporting-records',
      title: 'Supporting records',
      detail:
        'The workfile needs additional records such as a tax bill, prior appraisal, leases, income statements, or repair estimates.',
      severity: 'required',
    });
  }

  if (taxAppeal && !input.hasTaxBill && !caseView.outcome.appealOutcome) {
    gaps.push({
      id: 'tax-bill',
      title: 'Current tax bill',
      detail: 'Upload or keep the current tax bill so the assessed value can be verified against county records.',
      severity: delivered ? 'recommended' : 'required',
    });
  }

  if (taxAppeal && delivered && !caseView.filing.provenFiled && input.requiredDocuments?.length) {
    for (const document of input.requiredDocuments) {
      gaps.push({
        id: `county-doc-${document}`,
        title: document,
        detail: 'County filing rules list this document. Confirm it is in the packet before submitting.',
        severity: 'recommended',
      });
    }
  }

  if (caseView.nextAction.kind === 'correct_filing') {
    gaps.push({
      id: 'filing-correction',
      title: 'Rejected filing correction',
      detail:
        'The filing is rejected, not accepted. An upload alone does not prove acceptance. Correct the packet and wait for durable acceptance proof.',
      severity: 'required',
    });
  }

  if (caseView.nextAction.kind === 'record_filing_proof') {
    gaps.push({
      id: 'filing-proof',
      title: 'Filing confirmation or receipt',
      detail:
        'A filing date and method do not equal a filed appeal. Record a confirmation number, receipt, or certified-mail tracking event.',
      severity: 'required',
    });
  }

  return gaps;
}
