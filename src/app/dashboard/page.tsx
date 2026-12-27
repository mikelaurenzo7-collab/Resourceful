import { redirect } from 'next/navigation';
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
  toCaseCountyRuleInput,
  toCaseFormSubmissionInput,
  toCaseReportInput,
} from '@/lib/cases';
import DashboardAutoRefresh from '@/components/dashboard/DashboardAutoRefresh';
import CaseDashboardView from '@/components/case/CaseDashboardView';
import { isPreDeliveryStatus } from '@/lib/cases';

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
        jurisdiction: {
          countyFips: report.county_fips,
          countyName: report.county,
          ownershipKind: 'unknown',
          sourceVerified: false,
        },
      }),
    };
  });

  const currentEntry =
    caseViews.find(({ view }) => view.nextAction.kind !== 'none') ?? caseViews[0] ?? null;
  const history = caseViews
    .filter(({ report }) => report.id !== currentEntry?.report.id)
    .map(({ report, view }) => ({
      id: report.id,
      propertyAddress: report.property_address,
      locationLine: [report.city, report.state].filter(Boolean).join(', '),
      serviceLabel: getCustomerServiceLabel(report.service_type, report.desired_outcome),
      createdAtLabel: formatDate(report.created_at),
      view,
    }));

  const currentGaps = currentEntry
    ? buildEvidenceGaps({
        caseView: currentEntry.view,
        photosSkipped: currentEntry.report.photos_skipped,
        photoCount: photoCountByReport.get(currentEntry.report.id) ?? 0,
        hasTaxBill: currentEntry.report.has_tax_bill,
        pipelineErrorLog: currentEntry.report.pipeline_error_log,
        requiredDocuments: currentEntry.report.county_fips
          ? countyByFips.get(currentEntry.report.county_fips)?.required_documents ?? null
          : null,
      })
    : [];

  const daysSinceDelivery = currentEntry?.report.delivered_at
    ? Math.max(0, Math.floor((Date.now() - new Date(currentEntry.report.delivered_at).getTime()) / 86_400_000))
    : 0;

  return (
    <>
      <DashboardAutoRefresh hasActiveReport={Boolean(currentEntry && isPreDeliveryStatus(currentEntry.report.status))} />
      <CaseDashboardView
        userEmail={userEmail}
        userInitial={userInitial}
        reportsError={Boolean(reportsError)}
        current={
          currentEntry
            ? {
                id: currentEntry.report.id,
                propertyAddress: currentEntry.report.property_address,
                locationLine: [currentEntry.report.city, currentEntry.report.state].filter(Boolean).join(', '),
                serviceLabel: getCustomerServiceLabel(currentEntry.report.service_type, currentEntry.report.desired_outcome),
                createdAtLabel: formatDate(currentEntry.report.created_at),
                view: currentEntry.view,
                gaps: currentGaps,
                deliveredTaxAppeal:
                  currentEntry.report.status === 'delivered' && currentEntry.report.service_type === 'tax_appeal',
                daysSinceDelivery,
                filingStatus: currentEntry.report.filing_status,
                filedAt: currentEntry.report.filed_at,
                filingMethod: currentEntry.report.filing_method,
                appealOutcome: currentEntry.report.appeal_outcome,
                outcomeReportedAt: currentEntry.report.outcome_reported_at,
                deliveredAt: currentEntry.report.delivered_at,
              }
            : null
        }
        history={history}
      />
    </>
  );
}
