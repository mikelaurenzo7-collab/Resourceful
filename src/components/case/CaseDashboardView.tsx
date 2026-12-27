import { Suspense } from 'react';
import Link from 'next/link';
import AppealJourney from '@/components/dashboard/AppealJourney';
import OutcomeReporter from '@/components/dashboard/OutcomeReporter';
import CaseAppHeader from '@/components/case/CaseAppHeader';
import CaseBottomNav from '@/components/case/CaseBottomNav';
import CaseLegalNotice from '@/components/case/CaseLegalNotice';
import CaseStatusStrip from '@/components/case/CaseStatusStrip';
import CaseTimeline from '@/components/case/CaseTimeline';
import DeadlineCard from '@/components/case/DeadlineCard';
import EvidenceGapsCard from '@/components/case/EvidenceGapsCard';
import FilingStatusCard from '@/components/case/FilingStatusCard';
import NextActionCard from '@/components/case/NextActionCard';
import VerificationTaskCard from '@/components/case/VerificationTaskCard';
import { happensNextLabel, type CaseView } from '@/lib/cases';
import type { EvidenceGap } from '@/lib/cases/evidence-gaps';
import { formatCalendarDate } from '@/lib/utils/calendar-date';

export interface DashboardCaseCard {
  id: string;
  propertyAddress: string;
  locationLine: string;
  serviceLabel: string;
  createdAtLabel: string;
  view: CaseView;
}

interface CaseDashboardViewProps {
  userEmail: string;
  userInitial: string;
  preview?: boolean;
  reportsError?: boolean;
  current: (DashboardCaseCard & { gaps: EvidenceGap[]; deliveredTaxAppeal: boolean; daysSinceDelivery: number; filingStatus: string; filedAt: string | null; filingMethod: string | null; appealOutcome: string | null; outcomeReportedAt: string | null; deliveredAt: string | null }) | null;
  history: DashboardCaseCard[];
}

function deadlineLabel(view: CaseView): string {
  if (!view.deadline?.date) return 'Verify with county';
  return formatCalendarDate(view.deadline.date, { month: 'short', day: 'numeric' });
}

function evidenceLabel(gaps: EvidenceGap[]): string {
  const required = gaps.filter((gap) => gap.severity === 'required').length;
  if (required > 0) return `${required} required`;
  if (gaps.length > 0) return `${gaps.length} open`;
  return 'None outstanding';
}

export default function CaseDashboardView({
  userEmail,
  userInitial,
  preview = false,
  reportsError = false,
  current,
  history,
}: CaseDashboardViewProps) {
  return (
    <div className="case-file relative min-h-screen">
      {preview && (
        <p className="bg-navy px-4 py-2 text-center text-xs text-cream">
          Local design preview. This case file is fixture data and does not read production records.
        </p>
      )}

      <div className="relative z-10 pb-24 md:pb-10">
        <CaseAppHeader userEmail={userEmail} userInitial={userInitial} eyebrow={preview ? 'Preview case file' : 'Case file'} />

        <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
          <section className="rounded-file border border-paper-rule bg-paper-raised p-5 sm:p-6">
            <p className="rf-kicker">Current case</p>
            <h1 className="mt-2 font-display text-3xl text-ink">The file is open. Here is the next step.</h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-muted">
              Where the case stands, the deadline, missing evidence, and what happens after the next action.
            </p>
          </section>

          {reportsError && (
            <section className="rounded-file border border-red-700/20 bg-red-50 p-5 text-sm text-red-800">
              Cases could not be loaded completely. Refresh the page or contact support if the issue continues.
            </section>
          )}

          {!current ? (
            <section className="rounded-file border border-paper-rule bg-paper-raised p-8 text-center">
              <h2 className="font-display text-2xl text-ink">Open a case from the assessment notice.</h2>
              <p className="mx-auto mt-3 max-w-xl text-ink-muted">
                Start with the property, gather evidence, and keep the filing deadline in view.
              </p>
              <Link href="/start" className="rf-btn rf-btn-primary mt-6">
                Start a case
              </Link>
            </section>
          ) : (
            <>
              <CaseStatusStrip
                where={current.propertyAddress}
                nextAction={current.view.nextAction.title}
                deadline={deadlineLabel(current.view)}
                evidence={evidenceLabel(current.gaps)}
                happensNext={happensNextLabel(current.view.nextAction.kind)}
              />

              <section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                <div className="space-y-4">
                  <section className="rounded-file border border-paper-rule bg-paper-raised p-5">
                    <p className="rf-kicker">Where is my case</p>
                    <h2 className="mt-2 font-display text-2xl text-ink">{current.propertyAddress}</h2>
                    <p className="mt-1 text-sm text-ink-muted">
                      {current.locationLine} · {current.serviceLabel}
                    </p>
                    <p className="mt-3 text-sm text-ink-muted">{current.view.workfileLabel}</p>
                    <Link href={preview ? '/preview/case' : `/report/${current.id}`} className="mt-4 inline-flex text-sm font-semibold text-gold-dark">
                      Open the full case file
                    </Link>
                  </section>
                  <NextActionCard action={current.view.nextAction} />
                  <FilingStatusCard filing={current.view.filing} />
                </div>
                <div className="space-y-4">
                  <DeadlineCard deadline={current.view.deadline} />
                  <EvidenceGapsCard gaps={current.gaps} />
                </div>
              </section>
              {current.view.verificationTasks.map((task) => (
                <VerificationTaskCard key={task.id} task={task} />
              ))}

              <CaseTimeline steps={current.view.timeline} />

              {current.deliveredTaxAppeal && !preview && (
                <AppealJourney
                  reportId={current.id}
                  filingStatus={current.filingStatus}
                  filedAt={current.filedAt}
                  filingMethod={current.filingMethod}
                  appealOutcome={current.appealOutcome}
                  outcomeReportedAt={current.outcomeReportedAt}
                  deliveredAt={current.deliveredAt}
                  daysSinceDelivery={current.daysSinceDelivery}
                  confirmationNumber={current.view.filing.confirmationNumber}
                  trackingNumber={current.view.filing.trackingNumber}
                  receiptRecorded={current.view.filing.receiptRecorded}
                  provenFiled={current.view.filing.provenFiled}
                />
              )}

              {current.deliveredTaxAppeal && preview && (
                <section className="rounded-file border border-amber-700/25 bg-amber-50 p-5">
                  <p className="text-sm font-medium text-amber-950">A packet marked ready is not filed.</p>
                  <p className="mt-2 text-sm text-ink-muted">
                    File in your own name unless representation authority is verified. After submitting, record a confirmation number, receipt, or certified-mail tracking event.
                  </p>
                </section>
              )}

              {current.deliveredTaxAppeal && !preview && (
                <OutcomeReporter
                  reportId={current.id}
                  currentOutcome={current.appealOutcome}
                  assessedValue={null}
                />
              )}

              <CaseLegalNotice />
            </>
          )}

          {history.length > 0 && (
            <section className="space-y-3">
              <div>
                <p className="rf-kicker">History</p>
                <h2 className="mt-1 font-display text-2xl text-ink">Earlier cases</h2>
              </div>
              {history.map((item) => (
                <Link
                  key={item.id}
                  href={preview ? '/preview/case' : `/report/${item.id}`}
                  className="block rounded-file border border-paper-rule bg-paper-raised p-4 hover:border-gold/40"
                >
                  <p className="font-medium text-ink">{item.propertyAddress}</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {item.serviceLabel} · {item.createdAtLabel}
                  </p>
                  <p className="mt-2 text-sm text-ink-muted">{item.view.nextAction.title}</p>
                </Link>
              ))}
            </section>
          )}
        </main>
      </div>

      <Suspense fallback={null}>
        <CaseBottomNav caseId={preview ? DESIGN_PREVIEW_NAV_ID : current?.id ?? null} />
      </Suspense>
    </div>
  );
}

const DESIGN_PREVIEW_NAV_ID = 'preview';
