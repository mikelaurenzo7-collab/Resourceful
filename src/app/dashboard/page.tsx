import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import type { CountyRule, FormSubmission, Report } from '@/types/database';
import { logger } from '@/lib/logger';
import { getCustomerServiceLabel } from '@/lib/dashboard/report-status';
import {
  CASE_REPORT_SELECT,
  buildCaseView,
  buildEvidenceGaps,
  filingProofFromFormSubmission,
  isPreDeliveryStatus,
  toCaseCountyRuleInput,
  toCaseFormSubmissionInput,
  toCaseReportInput,
} from '@/lib/cases';
import DashboardAutoRefresh from '@/components/dashboard/DashboardAutoRefresh';
import AppealJourney from '@/components/dashboard/AppealJourney';
import OutcomeReporter from '@/components/dashboard/OutcomeReporter';
import CaseAppHeader from '@/components/case/CaseAppHeader';
import CaseBottomNav from '@/components/case/CaseBottomNav';
import CaseLegalNotice from '@/components/case/CaseLegalNotice';
import CaseTimeline from '@/components/case/CaseTimeline';
import DeadlineCard from '@/components/case/DeadlineCard';
import EvidenceGapsCard from '@/components/case/EvidenceGapsCard';
import NextActionCard from '@/components/case/NextActionCard';
import CaseStatusStrip from '@/components/case/CaseStatusStrip';

export const metadata: Metadata = {
  title: 'Case file',
  description: 'See the current case, exact next action, deadline confidence, and evidence still needed.',
  robots: { index: false, follow: false },
};

export const revalidate = 0;

type DashboardReport = Report & {
  city: string | null;
  state: string | null;
  county: string | null;
  county_fips: string | null;
  has_tax_bill: boolean;
  report_pdf_storage_path: string | null;
};

function formatDate(value: string | null | undefined): string {
  if (!value) return 'Not available';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not available';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login?redirect=/dashboard');

  const userEmail = user.email ?? '';
  const normalizedEmail = userEmail.toLowerCase();
  const userInitial = userEmail[0]?.toUpperCase() ?? 'U';

  try {
    const { createAdminClient } = await import('@/lib/supabase/admin');
    const admin = createAdminClient();
    await admin
      .from('reports')
      .update({ user_id: user.id })
      .eq('client_email', normalizedEmail)
      .is('user_id', null);
  } catch (linkError) {
    logger.warn({ error: String(linkError) }, '[dashboard] Report linking failed');
  }

  const { data: reportRows, error: reportsError } = await supabase
    .from('reports')
    .select(
      `${CASE_REPORT_SELECT}, city, state, county, county_fips, has_tax_bill, report_pdf_storage_path, client_email, case_strength_score`
    )
    .or(`user_id.eq.${user.id},client_email.eq.${normalizedEmail}`)
    .order('created_at', { ascending: false })
    .limit(50);

  if (reportsError) {
    logger.error({ error: reportsError.message }, '[dashboard] Failed to fetch reports');
  }

  const reports = (reportRows ?? []) as unknown as DashboardReport[];
  const reportIds = reports.map((report) => report.id);
  const countyFips = [...new Set(reports.map((report) => report.county_fips).filter(Boolean))] as string[];

  const { createAdminClient } = await import('@/lib/supabase/admin');
  const admin = createAdminClient();

  const [{ data: countyRows }, { data: submissionRows }, { data: photoRows }] = await Promise.all([
    countyFips.length > 0
      ? admin
          .from('county_rules')
          .select(
            'county_fips, next_appeal_deadline, appeal_deadline_rule, appeal_window_end_month, appeal_window_end_day, current_tax_year, hearing_typically_required, appeal_board_name, appeal_form_name, authorized_rep_allowed, required_documents'
          )
          .in('county_fips', countyFips)
      : Promise.resolve({ data: [] }),
    reportIds.length > 0
      ? admin
          .from('form_submissions')
          .select('report_id, confirmation_number, submitted_at, submission_status, notes, prefill_data')
          .in('report_id', reportIds)
      : Promise.resolve({ data: [] }),
    reportIds.length > 0
      ? admin.from('photos').select('report_id').in('report_id', reportIds)
      : Promise.resolve({ data: [] }),
  ]);

  const countyByFips = new Map<string, Partial<CountyRule> & { required_documents?: string[] | null }>();
  for (const row of (countyRows ?? []) as Array<Partial<CountyRule> & { county_fips: string }>) {
    if (!countyByFips.has(row.county_fips)) countyByFips.set(row.county_fips, row);
  }

  const submissionByReport = new Map<string, FormSubmission>();
  for (const row of (submissionRows ?? []) as FormSubmission[]) {
    if (!submissionByReport.has(row.report_id)) submissionByReport.set(row.report_id, row);
  }

  const photoCountByReport = new Map<string, number>();
  for (const row of (photoRows ?? []) as Array<{ report_id: string }>) {
    photoCountByReport.set(row.report_id, (photoCountByReport.get(row.report_id) ?? 0) + 1);
  }

  const caseViews = reports.map((report) => {
    const submission = submissionByReport.get(report.id) ?? null;
    return {
      report,
      view: buildCaseView({
        report: toCaseReportInput(report),
        countyRule: toCaseCountyRuleInput(report.county_fips ? countyByFips.get(report.county_fips) : null),
        filingProof: filingProofFromFormSubmission(submission),
        formSubmission: toCaseFormSubmissionInput(submission),
      }),
    };
  });

  const current =
    caseViews.find(({ view }) => view.nextAction.kind !== 'none') ?? caseViews[0] ?? null;
  const history = caseViews.filter(({ report }) => report.id !== current?.report.id);
  const currentGaps = current
    ? buildEvidenceGaps({
        caseView: current.view,
        photosSkipped: current.report.photos_skipped,
        photoCount: photoCountByReport.get(current.report.id) ?? 0,
        hasTaxBill: current.report.has_tax_bill,
        pipelineErrorLog: current.report.pipeline_error_log,
        requiredDocuments: current.report.county_fips
          ? countyByFips.get(current.report.county_fips)?.required_documents ?? null
          : null,
      })
    : [];

  const daysSinceDelivery = current?.report.delivered_at
    ? Math.max(0, Math.floor((Date.now() - new Date(current.report.delivered_at).getTime()) / 86_400_000))
    : 0;

  return (
    <div className="case-file relative min-h-screen">
      <DashboardAutoRefresh hasActiveReport={Boolean(current && isPreDeliveryStatus(current.report.status))} />

      <div className="relative z-10 pb-24 md:pb-10">
        <CaseAppHeader userEmail={userEmail} userInitial={userInitial} />

        <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
          <section>
            <p className="rf-kicker">Current case</p>
            <h1 className="mt-2 font-display text-3xl text-ink">What needs to happen next.</h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-muted">
              Deadline, next action, and evidence gaps stay on this screen so the case can move from notice to filing proof.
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
                where={current.report.property_address}
                nextAction={current.view.nextAction.title}
                deadline={
                  current.view.deadline?.date
                    ? new Date(current.view.deadline.date).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })
                    : 'Verify with county'
                }
                evidence={
                  currentGaps.filter((gap) => gap.severity === 'required').length > 0
                    ? `${currentGaps.filter((gap) => gap.severity === 'required').length} required`
                    : currentGaps.length > 0
                      ? `${currentGaps.length} open`
                      : 'None outstanding'
                }
                happensNext={current.view.nextAction.description}
              />

              <section className="rounded-file border border-paper-rule bg-paper-raised p-5">
                <p className="text-sm font-medium text-ink">{current.report.property_address}</p>
                <p className="mt-1 text-xs text-ink-muted">
                  {[current.report.city, current.report.state].filter(Boolean).join(', ')}
                  {' · '}
                  {getCustomerServiceLabel(current.report.service_type, current.report.desired_outcome)}
                </p>
                <p className="mt-3 text-xs text-ink-muted">{current.view.workfileLabel}</p>
              </section>

              <NextActionCard action={current.view.nextAction} />

              <div className="grid gap-4 md:grid-cols-2">
                <DeadlineCard deadline={current.view.deadline} />
                <EvidenceGapsCard gaps={currentGaps} />
              </div>

              <CaseTimeline steps={current.view.timeline} />

              {current.report.status === 'delivered' && current.report.service_type === 'tax_appeal' && (
                <AppealJourney
                  reportId={current.report.id}
                  filingStatus={current.report.filing_status}
                  filedAt={current.report.filed_at}
                  filingMethod={current.report.filing_method}
                  appealOutcome={current.report.appeal_outcome}
                  outcomeReportedAt={current.report.outcome_reported_at}
                  deliveredAt={current.report.delivered_at}
                  daysSinceDelivery={daysSinceDelivery}
                  confirmationNumber={current.view.filing.confirmationNumber}
                  trackingNumber={current.view.filing.trackingNumber}
                  receiptRecorded={current.view.filing.receiptRecorded}
                  provenFiled={current.view.filing.provenFiled}
                />
              )}

              {current.report.status === 'delivered' && current.report.service_type === 'tax_appeal' && (
                <OutcomeReporter
                  reportId={current.report.id}
                  currentOutcome={current.report.appeal_outcome}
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
              {history.map(({ report, view }) => (
                <Link
                  key={report.id}
                  href={`/report/${report.id}`}
                  className="block rounded-file border border-paper-rule bg-paper-raised p-4 hover:border-gold/40"
                >
                  <p className="font-medium text-ink">{report.property_address}</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {getCustomerServiceLabel(report.service_type, report.desired_outcome)} · {formatDate(report.created_at)}
                  </p>
                  <p className="mt-2 text-sm text-ink-muted">{view.nextAction.title}</p>
                </Link>
              ))}
            </section>
          )}
        </main>
      </div>

      <Suspense fallback={null}>
        <CaseBottomNav caseId={current?.report.id ?? null} />
      </Suspense>
    </div>
  );
}
