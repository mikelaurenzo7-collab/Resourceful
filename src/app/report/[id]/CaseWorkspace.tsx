'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Wordmark from '@/components/ui/Wordmark';
import AppealJourney from '@/components/dashboard/AppealJourney';
import OutcomeReporter from '@/components/dashboard/OutcomeReporter';
import CaseBottomNav from '@/components/case/CaseBottomNav';
import CaseLegalNotice from '@/components/case/CaseLegalNotice';
import CaseTimeline from '@/components/case/CaseTimeline';
import DeadlineCard from '@/components/case/DeadlineCard';
import EvidenceGapsCard from '@/components/case/EvidenceGapsCard';
import FilingStatusCard from '@/components/case/FilingStatusCard';
import NextActionCard from '@/components/case/NextActionCard';
import VerificationTaskCard from '@/components/case/VerificationTaskCard';
import CaseStatusStrip from '@/components/case/CaseStatusStrip';
import ReportMarkdown from '@/components/case/ReportMarkdown';
import { getNarrativeDisplayName } from '@/lib/report-narratives';
import {
  CASE_WORKFILE_LABEL,
  buildCaseView,
  buildEvidenceGaps,
  filingProofFromFormSubmission,
  happensNextLabel,
  toCaseCountyRuleInput,
} from '@/lib/cases';
import type { CaseReportInput } from '@/lib/cases';
import type { ReportStatus, ServiceType } from '@/types/database';
import { formatCalendarDate } from '@/lib/utils/calendar-date';

const CASE_TABS = ['overview', 'evidence', 'workfile', 'file', 'hearing', 'decision'] as const;
type CaseTab = (typeof CASE_TABS)[number];

interface CountyInfo {
  name: string;
  state: string;
  appealBoardName: string;
  appealBoardAddress: string | null;
  appealBoardPhone: string | null;
  acceptsOnlineFiling: boolean;
  portalUrl: string | null;
  acceptsEmailFiling: boolean;
  filingEmail: string | null;
  requiresMailFiling: boolean;
  appealDeadlineRule: string;
  nextAppealDeadline: string | null;
  currentTaxYear: number | null;
  assessmentCycle: string | null;
  appealFormName: string | null;
  formDownloadUrl: string | null;
  filingFeeCents: number;
  filingFeeNotes: string | null;
  requiredDocuments: string[] | null;
  filingSteps: { step_number: number; title: string; description: string; url?: string; form_name?: string }[] | null;
  hearingTypicallyRequired: boolean;
  hearingFormat: string | null;
  hearingDurationMinutes: number | null;
  virtualHearingAvailable: boolean;
  virtualHearingPlatform: string | null;
  informalReviewAvailable: boolean;
  informalReviewNotes: string | null;
  typicalResolutionWeeksMin: number | null;
  typicalResolutionWeeksMax: number | null;
  furtherAppealBody: string | null;
  proSeTips: string | null;
  appealWindowEndMonth?: number | null;
  appealWindowEndDay?: number | null;
  authorizedRepAllowed?: boolean | null;
}

interface ViewerPayload {
  ready: boolean;
  status: string;
  message?: string;
  reportId?: string;
  propertyAddress?: string;
  serviceType?: string;
  desiredOutcome?: string | null;
  reviewTier?: string;
  assessedValue?: number;
  concludedValue?: number;
  potentialSavings?: number;
  assessedValueKnown?: boolean;
  assessedValueEstimated?: boolean;
  pdfUrl?: string | null;
  filingGuide?: string | null;
  deliveredAt?: string | null;
  county?: CountyInfo | null;
  countyFips?: string | null;
  outcomeReportedAt?: string | null;
  appealOutcome?: string | null;
  caseStrengthScore?: number | null;
  compCount?: number;
  qualifiedCompCount?: number;
  photoCount?: number;
  photoDefectCount?: number | null;
  photosSkipped?: boolean;
  hasTaxBill?: boolean;
  createdAt?: string;
  pipelineLastCompletedStage?: string | null;
  pipelineErrorLog?: Record<string, unknown> | null;
  pipelineStartedAt?: string | null;
  pipelineCompletedAt?: string | null;
  approvedAt?: string | null;
  filingStatus?: string;
  filedAt?: string | null;
  filingMethod?: string | null;
  actualSavingsCents?: number | null;
  formSubmission?: {
    confirmationNumber: string | null;
    submittedAt: string | null;
    submissionStatus: string;
    notes: string | null;
    prefillData: Record<string, unknown> | null;
  } | null;
  comparableSales?: {
    address: string | null;
    salePrice: number | null;
    saleDate: string | null;
    buildingSqft: number | null;
    adjustedPricePerSqft: number | null;
    distanceMiles: number | null;
    netAdjustmentPct: number | null;
    isDistressedSale: boolean | null;
    isWeakComparable: boolean | null;
  }[];
  narratives?: { sectionName: string; content: string }[];
}

function isCaseTab(value: string | null): value is CaseTab {
  return CASE_TABS.includes(value as CaseTab);
}

function formatDollar(value: number): string {
  return `$${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

function CaseWorkspaceInner() {
  const params = useParams();
  const searchParams = useSearchParams();
  const reportId = params.id as string;
  const reportAccessToken = searchParams.get('token');
  const requestedTab = searchParams.get('tab');
  const viewerUrl = reportAccessToken
    ? `/api/reports/${reportId}/viewer?token=${encodeURIComponent(reportAccessToken)}`
    : `/api/reports/${reportId}/viewer`;
  const downloadUrl = reportAccessToken
    ? `/api/reports/${reportId}/download?token=${encodeURIComponent(reportAccessToken)}`
    : `/api/reports/${reportId}/download`;

  const [data, setData] = useState<ViewerPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<CaseTab>(isCaseTab(requestedTab) ? requestedTab : 'overview');

  useEffect(() => {
    if (isCaseTab(requestedTab)) setActiveTab(requestedTab);
  }, [requestedTab]);

  useEffect(() => {
    if (!reportId) return;
    let cancelled = false;
    let pollTimer: ReturnType<typeof setTimeout>;
    let pollCount = 0;

    const poll = () => {
      if (cancelled || pollCount >= 60) return;
      pollCount += 1;
      const delay = Math.min(10000 * Math.pow(1.5, Math.min(pollCount - 1, 3)), 30000);
      pollTimer = setTimeout(async () => {
        try {
          const res = await fetch(viewerUrl);
          if (res.ok) {
            const json = (await res.json()) as ViewerPayload;
            if (!cancelled) setData(json);
            if (json.ready) return;
          }
        } catch {
          /* ignore transient polling errors */
        }
        if (!cancelled) poll();
      }, delay);
    };

    const fetchCase = async () => {
      try {
        const res = await fetch(viewerUrl);
        if (!res.ok) {
          setError(res.status === 404 ? 'Case not found.' : 'Failed to load this case.');
          return;
        }
        const json = (await res.json()) as ViewerPayload;
        if (!cancelled) setData(json);
        if (!json.ready && !cancelled) poll();
      } catch {
        setError('Failed to load this case. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchCase();
    return () => {
      cancelled = true;
      clearTimeout(pollTimer);
    };
  }, [reportId, viewerUrl]);

  const caseView = useMemo(() => {
    if (!data?.serviceType || !data.propertyAddress || !data.status) return null;
    const report: CaseReportInput = {
      id: reportId,
      service_type: data.serviceType as ServiceType,
      property_address: data.propertyAddress,
      status: data.status as ReportStatus,
      desired_outcome: data.desiredOutcome ?? null,
      pipeline_last_completed_stage: data.pipelineLastCompletedStage ?? null,
      pipeline_error_log: data.pipelineErrorLog ?? null,
      photos_skipped: data.photosSkipped ?? false,
      created_at: data.createdAt ?? new Date().toISOString(),
      pipeline_started_at: data.pipelineStartedAt ?? null,
      pipeline_completed_at: data.pipelineCompletedAt ?? null,
      approved_at: data.approvedAt ?? null,
      delivered_at: data.deliveredAt ?? null,
      filing_status: data.filingStatus ?? 'not_started',
      filed_at: data.filedAt ?? null,
      filing_method: data.filingMethod ?? null,
      appeal_outcome: data.appealOutcome ?? null,
      outcome_reported_at: data.outcomeReportedAt ?? null,
      actual_savings_cents: data.actualSavingsCents ?? null,
      review_tier: (data.reviewTier as CaseReportInput['review_tier']) ?? 'auto',
    };

    return buildCaseView({
      report,
      countyRule: toCaseCountyRuleInput(
        data.county
          ? {
              next_appeal_deadline: data.county.nextAppealDeadline,
              appeal_deadline_rule: data.county.appealDeadlineRule,
              appeal_window_end_month: data.county.appealWindowEndMonth ?? null,
              appeal_window_end_day: data.county.appealWindowEndDay ?? null,
              current_tax_year: data.county.currentTaxYear,
              county_fips: data.countyFips ?? '',
              hearing_typically_required: data.county.hearingTypicallyRequired,
              appeal_board_name: data.county.appealBoardName,
              appeal_form_name: data.county.appealFormName,
              authorized_rep_allowed: data.county.authorizedRepAllowed ?? null,
            }
          : null
      ),
      filingProof: filingProofFromFormSubmission(
        data.formSubmission
          ? {
              confirmation_number: data.formSubmission.confirmationNumber,
              notes: data.formSubmission.notes,
              prefill_data: data.formSubmission.prefillData,
              submission_status: data.formSubmission.submissionStatus,
            }
          : null
      ),
      formSubmission: data.formSubmission
        ? {
            confirmation_number: data.formSubmission.confirmationNumber,
            submitted_at: data.formSubmission.submittedAt,
            submission_status: data.formSubmission.submissionStatus,
          }
        : null,
      jurisdiction: {
        countyFips: data.countyFips ?? null,
        countyName: data.county?.name ?? null,
        ownershipKind: 'unknown',
        sourceVerified: false,
      },
    });
  }, [data, reportId]);

  const gaps = useMemo(() => {
    if (!caseView || !data) return [];
    return buildEvidenceGaps({
      caseView,
      photosSkipped: data.photosSkipped ?? false,
      photoCount: data.photoCount ?? 0,
      hasTaxBill: data.hasTaxBill ?? false,
      pipelineErrorLog: data.pipelineErrorLog,
      requiredDocuments: data.county?.requiredDocuments,
    });
  }, [caseView, data]);

  if (loading) {
    return (
      <main className="case-file flex min-h-screen items-center justify-center">
        <p className="text-ink-muted">Loading case file...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="case-file flex min-h-screen items-center justify-center px-6">
        <div className="max-w-md text-center">
          <p className="mb-6 text-ink-muted">{error}</p>
          <Link href="/dashboard" className="text-gold-dark hover:text-gold">
            Back to case file
          </Link>
        </div>
      </main>
    );
  }

  if (!data || !caseView) return null;

  const isTaxAppeal = data.serviceType === 'tax_appeal';
  const visibleTabs = isTaxAppeal ? CASE_TABS : (['overview', 'evidence', 'workfile'] as const);
  const daysSinceDelivery = data.deliveredAt
    ? Math.max(0, Math.floor((Date.now() - new Date(data.deliveredAt).getTime()) / 86_400_000))
    : 0;

  return (
    <main className="case-file min-h-screen pb-24 md:pb-10">
      <nav className="sticky top-0 z-40 border-b border-paper-rule bg-paper-raised/95">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-lg">
              <Wordmark className="[&_span:last-child]:text-ink" />
            </Link>
            <Link href="/dashboard" className="text-sm text-ink-muted hover:text-ink">
              Case file
            </Link>
          </div>
          {data.ready && (
            <a href={downloadUrl} className="rf-btn rf-btn-primary min-h-10 px-3 py-2 text-sm">
              Download workfile
            </a>
          )}
        </div>
      </nav>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <p className="rf-kicker">
          {isTaxAppeal ? 'Tax appeal case' : 'Valuation case'}
        </p>
        <h1 className="mt-2 font-display text-2xl text-ink sm:text-3xl">{data.propertyAddress}</h1>
        <p className="mt-2 text-sm text-ink-muted">{CASE_WORKFILE_LABEL}</p>

        <div className="mt-5">
          <CaseStatusStrip
            where={data.propertyAddress ?? 'This case'}
            nextAction={caseView.nextAction.title}
            deadline={
              caseView.deadline?.date
                ? formatCalendarDate(caseView.deadline.date, {
                    month: 'short',
                    day: 'numeric',
                  })
                : 'Verify with county'
            }
            evidence={
              gaps.filter((gap) => gap.severity === 'required').length > 0
                ? `${gaps.filter((gap) => gap.severity === 'required').length} required`
                : gaps.length > 0
                  ? `${gaps.length} open`
                  : 'None outstanding'
            }
            happensNext={happensNextLabel(caseView.nextAction.kind)}
          />
        </div>

        <div className="mt-6 grid grid-cols-3 gap-1 rounded-md border border-paper-rule bg-paper-raised p-1 sm:flex sm:flex-wrap" role="tablist" aria-label="Case sections">
          {visibleTabs.map((tab) => (
            <button
              key={tab}
              role="tab"
              aria-selected={activeTab === tab}
              onClick={() => setActiveTab(tab)}
              className={`rounded-md px-2 py-2 text-sm font-medium sm:px-3 ${
                activeTab === tab ? 'bg-gold/20 text-gold-dark' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab[0].toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        <div className="mt-6 space-y-5">
          {activeTab === 'overview' && (
            <>
              {!data.ready && (
                <section className="rounded-2xl border border-gold/15 bg-gold/[0.04] p-5">
                  <p className="text-sm text-cream/70">{data.message}</p>
                </section>
              )}
              <NextActionCard action={caseView.nextAction} />
              <FilingStatusCard filing={caseView.filing} />
              <div className="grid gap-4 md:grid-cols-2">
                <DeadlineCard deadline={caseView.deadline} />
                <EvidenceGapsCard gaps={gaps} />
              </div>
              {caseView.verificationTasks.map((task) => (
                <VerificationTaskCard key={task.id} task={task} />
              ))}
              {data.ready && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-gold/10 p-4">
                    <p className="text-[10px] uppercase tracking-widest text-cream/35">Assessed value</p>
                    <p className="mt-2 font-display text-2xl text-cream">
                      {data.assessedValue && data.assessedValue > 0 ? formatDollar(data.assessedValue) : '—'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-gold/20 p-4">
                    <p className="text-[10px] uppercase tracking-widest text-gold/60">Concluded value</p>
                    <p className="mt-2 font-display text-2xl text-gold">
                      {data.concludedValue && data.concludedValue > 0 ? formatDollar(data.concludedValue) : '—'}
                    </p>
                  </div>
                  {isTaxAppeal && (
                    <div className="rounded-xl border border-emerald-500/20 p-4">
                      <p className="text-[10px] uppercase tracking-widest text-emerald-400/60">Potential reduction</p>
                      <p className="mt-2 font-display text-2xl text-emerald-400">
                        {data.potentialSavings && data.potentialSavings > 0 ? formatDollar(data.potentialSavings) : '—'}
                      </p>
                    </div>
                  )}
                </div>
              )}
              <CaseTimeline steps={caseView.timeline} />
            </>
          )}

          {activeTab === 'evidence' && (
            <>
              <EvidenceGapsCard gaps={gaps} />
              <section className="rounded-2xl border border-gold/10 p-5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold/70">Evidence on file</p>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <p className="text-2xl text-cream">{data.photoCount ?? 0}</p>
                    <p className="text-xs text-cream/40">Photos</p>
                  </div>
                  <div>
                    <p className="text-2xl text-cream">{data.compCount ?? 0}</p>
                    <p className="text-xs text-cream/40">Comparable sales</p>
                  </div>
                  <div>
                    <p className="text-2xl text-cream">{data.photoDefectCount ?? 0}</p>
                    <p className="text-xs text-cream/40">Condition issues</p>
                  </div>
                  <div>
                    <p className="text-2xl text-cream">{data.hasTaxBill ? 'Yes' : 'No'}</p>
                    <p className="text-xs text-cream/40">Tax bill</p>
                  </div>
                </div>
              </section>
              {data.comparableSales && data.comparableSales.length > 0 && (
                <section className="overflow-hidden rounded-2xl border border-gold/10">
                  <div className="border-b border-gold/10 px-5 py-3 text-xs uppercase tracking-widest text-gold/70">
                    Comparable sales
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-[10px] uppercase tracking-wider text-cream/40">
                          <th className="px-4 py-3">Address</th>
                          <th className="px-4 py-3 text-right">Sale price</th>
                          <th className="px-4 py-3 text-right">Adj $/SF</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.comparableSales.map((comp, index) => (
                          <tr key={index} className="border-t border-white/[0.04]">
                            <td className="px-4 py-3 text-cream">{comp.address || 'Address withheld'}</td>
                            <td className="px-4 py-3 text-right text-cream">
                              {comp.salePrice ? formatDollar(comp.salePrice) : '—'}
                            </td>
                            <td className="px-4 py-3 text-right text-gold">
                              {comp.adjustedPricePerSqft ? `$${comp.adjustedPricePerSqft.toFixed(0)}` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          )}

          {activeTab === 'workfile' && (
            <>
              <section className="rounded-2xl border border-gold/15 p-5">
                <p className="text-sm text-cream/70">
                  This workfile is an {CASE_WORKFILE_LABEL}. It is not a certified appraisal.
                </p>
                {data.ready ? (
                  <a
                    href={downloadUrl}
                    className="mt-4 inline-flex rounded-lg bg-gradient-to-r from-gold-light via-gold to-gold-dark px-4 py-2 text-sm font-semibold text-navy-deep"
                  >
                    Download workfile PDF
                  </a>
                ) : (
                  <p className="mt-3 text-sm text-cream/45">{data.message}</p>
                )}
              </section>
              {data.narratives?.map((narrative) => (
                <section key={narrative.sectionName} className="rounded-2xl border border-gold/10 p-5">
                  <p className="text-xs uppercase tracking-widest text-gold/70">
                    {getNarrativeDisplayName(narrative.sectionName)}
                  </p>
                  <div className="mt-3">
                    <ReportMarkdown content={narrative.content} />
                  </div>
                </section>
              ))}
            </>
          )}

          {activeTab === 'file' && isTaxAppeal && (
            <>
              <section className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.05] p-5">
                <p className="text-sm font-medium text-amber-200">A packet marked ready is not filed.</p>
                <p className="mt-2 text-sm text-cream/55">
                  File in your own name unless representation authority is verified. After submitting, record a
                  confirmation number, receipt, or certified-mail tracking event.
                </p>
              </section>
              <DeadlineCard deadline={caseView.deadline} />
              {data.county && (
                <section className="space-y-4 rounded-2xl border border-gold/10 p-5">
                  <p className="text-xs uppercase tracking-widest text-gold/70">County filing path</p>
                  <p className="text-cream">{data.county.appealBoardName}</p>
                  {data.county.acceptsOnlineFiling && data.county.portalUrl && (
                    <a
                      href={data.county.portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex text-sm text-gold"
                    >
                      Open {data.county.name} filing portal
                    </a>
                  )}
                  {data.county.filingSteps?.map((step) => (
                    <div key={step.step_number}>
                      <p className="text-sm text-cream">{step.title}</p>
                      <p className="text-xs text-cream/45">{step.description}</p>
                    </div>
                  ))}
                  {data.filingGuide && <ReportMarkdown content={data.filingGuide} />}
                </section>
              )}
              {data.ready && (
                <AppealJourney
                  reportId={reportId}
                  filingStatus={data.filingStatus ?? 'not_started'}
                  filedAt={data.filedAt ?? null}
                  filingMethod={data.filingMethod ?? null}
                  appealOutcome={data.appealOutcome ?? null}
                  outcomeReportedAt={data.outcomeReportedAt ?? null}
                  deliveredAt={data.deliveredAt ?? null}
                  daysSinceDelivery={daysSinceDelivery}
                  confirmationNumber={caseView.filing.confirmationNumber}
                  trackingNumber={caseView.filing.trackingNumber}
                  receiptRecorded={caseView.filing.receiptRecorded}
                  provenFiled={caseView.filing.provenFiled}
                />
              )}
            </>
          )}

          {activeTab === 'hearing' && isTaxAppeal && (
            <section className="space-y-4 rounded-2xl border border-gold/10 p-5">
              <p className="text-xs uppercase tracking-widest text-gold/70">Hearing</p>
              {!caseView.filing.provenFiled ? (
                <p className="text-sm text-cream/55">
                  Hearing prep starts after durable filing proof is recorded. A date and method alone are not enough.
                </p>
              ) : data.county?.hearingTypicallyRequired === false ? (
                <p className="text-sm text-cream/55">County rules do not typically require a hearing for this appeal.</p>
              ) : (
                <>
                  <p className="text-sm text-cream">
                    Prepare evidence for {data.county?.appealBoardName ?? 'the appeal board'}.
                  </p>
                  {data.county?.hearingFormat && (
                    <p className="text-sm text-cream/55">Format: {data.county.hearingFormat.replace(/_/g, ' ')}</p>
                  )}
                  {data.county?.proSeTips && <ReportMarkdown content={data.county.proSeTips} />}
                  {data.narratives
                    ?.filter((narrative) => narrative.sectionName === 'hearing_script')
                    .map((narrative) => (
                      <ReportMarkdown key={narrative.sectionName} content={narrative.content} />
                    ))}
                </>
              )}
            </section>
          )}

          {activeTab === 'decision' && isTaxAppeal && (
            <>
              {!caseView.filing.provenFiled ? (
                <section className="rounded-2xl border border-gold/10 p-5 text-sm text-cream/55">
                  Record filing proof before treating a decision as part of a filed appeal.
                </section>
              ) : (
                <OutcomeReporter
                  reportId={reportId}
                  currentOutcome={data.appealOutcome ?? null}
                  assessedValue={data.assessedValue ?? null}
                />
              )}
            </>
          )}

          <CaseLegalNotice />
          <p className="text-center text-[10px] text-cream/20">Case ID: {reportId}</p>
        </div>
      </div>

      <Suspense fallback={null}>
        <CaseBottomNav caseId={reportId} />
      </Suspense>
    </main>
  );
}

export default function CaseWorkspace() {
  return (
    <Suspense
      fallback={
        <main className="case-file flex min-h-screen items-center justify-center">
          <p className="text-ink-muted">Loading case file...</p>
        </main>
      }
    >
      <CaseWorkspaceInner />
    </Suspense>
  );
}
