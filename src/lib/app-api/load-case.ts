import { createAdminClient } from '@/lib/supabase/admin';
import { getReportById, getReportWithDetails, type ReportWithDetails } from '@/lib/repository/reports';
import type { AppAuthSuccess } from '@/lib/supabase/request-auth';
import type { CountyRule, FormSubmission, Photo, Report } from '@/types/database';
import {
  CASE_COUNTY_RULE_SELECT,
  CASE_REPORT_SELECT,
  buildCaseView,
  filingProofFromFormSubmission,
  toCaseCountyRuleInput,
  toCaseFormSubmissionInput,
  toCaseReportInput,
} from '@/lib/cases';
import { isReportOwner } from './ownership';
import {
  FILING_RECEIPT_CAPTION,
  parseFilingProofNotes,
  type DurableFilingProof,
} from './filing-proof';
import { resolveNextAction, type CaseNextAction } from './next-action';

export const CASE_LIST_COLUMNS =
  `${CASE_REPORT_SELECT}, user_id, client_email, property_type, city, state, county, county_fips`;

export interface CaseDeadline {
  date: string | null;
  rule: string | null;
  confidence: 'county_rule' | 'unverified';
}

export interface CaseSummary {
  id: string;
  property_address: string;
  city: string | null;
  state: string | null;
  county: string | null;
  service_type: Report['service_type'];
  property_type: Report['property_type'];
  status: Report['status'];
  filing_status: string;
  filed_at: string | null;
  filing_method: string | null;
  appeal_outcome: string | null;
  delivered_at: string | null;
  created_at: string;
  filed_with_proof: boolean;
  next_action: CaseNextAction;
}

export interface CaseDetail extends CaseSummary {
  pin: string | null;
  review_tier: Report['review_tier'];
  photos_skipped: boolean;
  photo_count: number;
  has_tax_bill: boolean;
  outcome_reported_at: string | null;
  actual_savings_cents: number | null;
  filing_proof: DurableFilingProof;
  deadline: CaseDeadline;
  workfile: {
    delivered: boolean;
    pdf_available: boolean;
    case_strength_score: number | null;
  };
}

type CaseListRow = Report & {
  city: string | null;
  state: string | null;
  county: string | null;
  county_fips: string | null;
};

type SubmissionRow = Pick<
  FormSubmission,
  'report_id' | 'confirmation_number' | 'submitted_at' | 'submission_status' | 'notes' | 'prefill_data'
>;

type CountyRuleRow = Partial<CountyRule> & {
  county_fips?: string | null;
  county_name?: string | null;
  state_abbreviation?: string | null;
};

function proofFromSubmission(
  submission: SubmissionRow | null,
  photos: Array<Pick<Photo, 'caption' | 'storage_path'>>
): DurableFilingProof {
  const fromNotes = parseFilingProofNotes(submission?.notes);
  const receiptPhoto = photos.find((photo) => photo.caption === FILING_RECEIPT_CAPTION);
  return {
    confirmationNumber: submission?.confirmation_number ?? fromNotes.confirmationNumber,
    receiptStoragePath: fromNotes.receiptStoragePath ?? receiptPhoto?.storage_path ?? null,
  };
}

function countyKey(county: string | null | undefined, state: string | null | undefined): string | null {
  if (!county || !state) return null;
  return `${county.trim().toLowerCase()}|${state.trim().toLowerCase()}`;
}

async function loadProofMaps(reportIds: string[]): Promise<{
  submissions: Map<string, SubmissionRow>;
  photos: Map<string, Array<Pick<Photo, 'report_id' | 'caption' | 'storage_path'>>>;
  photoCounts: Map<string, number>;
}> {
  const submissions = new Map<string, SubmissionRow>();
  const photos = new Map<string, Array<Pick<Photo, 'report_id' | 'caption' | 'storage_path'>>>();
  const photoCounts = new Map<string, number>();

  if (reportIds.length === 0) {
    return { submissions, photos, photoCounts };
  }

  const admin = createAdminClient();
  const [{ data: submissionRows }, { data: photoRows }] = await Promise.all([
    admin
      .from('form_submissions')
      .select('report_id, confirmation_number, submitted_at, submission_status, notes, prefill_data')
      .in('report_id', reportIds),
    admin.from('photos').select('report_id, caption, storage_path').in('report_id', reportIds),
  ]);

  for (const row of (submissionRows ?? []) as SubmissionRow[]) {
    submissions.set(row.report_id, row);
  }

  for (const row of (photoRows ?? []) as Array<Pick<Photo, 'report_id' | 'caption' | 'storage_path'>>) {
    const list = photos.get(row.report_id) ?? [];
    list.push(row);
    photos.set(row.report_id, list);
    photoCounts.set(row.report_id, (photoCounts.get(row.report_id) ?? 0) + 1);
  }

  return { submissions, photos, photoCounts };
}

async function loadCountyRules(reports: CaseListRow[]): Promise<{
  byFips: Map<string, CountyRuleRow>;
  byCountyState: Map<string, CountyRuleRow>;
}> {
  const byFips = new Map<string, CountyRuleRow>();
  const byCountyState = new Map<string, CountyRuleRow>();
  const countyFips = [...new Set(reports.map((report) => report.county_fips).filter(Boolean))] as string[];
  const admin = createAdminClient();

  if (countyFips.length > 0) {
    const { data } = await admin
      .from('county_rules')
      .select(`${CASE_COUNTY_RULE_SELECT}, county_fips, county_name, state_abbreviation`)
      .in('county_fips', countyFips);

    for (const row of (data ?? []) as CountyRuleRow[]) {
      if (row.county_fips && !byFips.has(row.county_fips)) byFips.set(row.county_fips, row);
      const key = countyKey(row.county_name, row.state_abbreviation);
      if (key && !byCountyState.has(key)) byCountyState.set(key, row);
    }
  }

  const missing = reports.filter((report) => {
    if (report.county_fips && byFips.has(report.county_fips)) return false;
    return Boolean(countyKey(report.county, report.state));
  });

  for (const report of missing) {
    const key = countyKey(report.county, report.state);
    if (!key || byCountyState.has(key) || !report.county || !report.state) continue;

    const { data } = await admin
      .from('county_rules')
      .select(`${CASE_COUNTY_RULE_SELECT}, county_fips, county_name, state_abbreviation`)
      .eq('county_name', report.county)
      .eq('state_abbreviation', report.state)
      .maybeSingle();

    const row = (data ?? null) as CountyRuleRow | null;
    if (!row) continue;
    byCountyState.set(key, row);
    if (row.county_fips && !byFips.has(row.county_fips)) byFips.set(row.county_fips, row);
  }

  return { byFips, byCountyState };
}

function countyRuleForReport(
  report: CaseListRow,
  maps: { byFips: Map<string, CountyRuleRow>; byCountyState: Map<string, CountyRuleRow> }
): CountyRuleRow | null {
  if (report.county_fips && maps.byFips.has(report.county_fips)) {
    return maps.byFips.get(report.county_fips) ?? null;
  }
  const key = countyKey(report.county, report.state);
  return key ? maps.byCountyState.get(key) ?? null : null;
}

function toApiDeadline(viewDeadline: ReturnType<typeof buildCaseView>['deadline'], countyRule: CountyRuleRow | null): CaseDeadline {
  if (viewDeadline && !viewDeadline.requiresVerification && viewDeadline.date) {
    return {
      date: viewDeadline.date,
      rule: countyRule?.appeal_deadline_rule ?? viewDeadline.displayText,
      confidence: 'county_rule',
    };
  }

  return {
    date: viewDeadline?.requiresVerification ? null : viewDeadline?.date ?? null,
    rule: countyRule?.appeal_deadline_rule ?? null,
    confidence: 'unverified',
  };
}

function mergedFilingProof(
  submission: SubmissionRow | null,
  photos: Array<Pick<Photo, 'caption' | 'storage_path'>>
) {
  const durableProof = proofFromSubmission(submission, photos);
  const filingProof = filingProofFromFormSubmission(submission) ?? {
    confirmationNumber: durableProof.confirmationNumber,
    trackingNumber: null,
    receiptRecorded: false,
    uploadRecorded: Boolean(durableProof.receiptStoragePath),
  };
  if (durableProof.receiptStoragePath) {
    filingProof.uploadRecorded = true;
  }
  if (!filingProof.confirmationNumber && durableProof.confirmationNumber) {
    filingProof.confirmationNumber = durableProof.confirmationNumber;
  }
  return filingProof;
}

function toSummary(
  report: CaseListRow,
  submission: SubmissionRow | null,
  photos: Array<Pick<Photo, 'caption' | 'storage_path'>>,
  countyRule: CountyRuleRow | null
): { summary: CaseSummary; view: ReturnType<typeof buildCaseView> } {
  const caseInput = {
    report: toCaseReportInput(report),
    countyRule: toCaseCountyRuleInput(countyRule),
    filingProof: mergedFilingProof(submission, photos),
    formSubmission: toCaseFormSubmissionInput(submission),
  };
  const view = buildCaseView(caseInput);

  return {
    view,
    summary: {
      id: report.id,
      property_address: report.property_address,
      city: report.city,
      state: report.state,
      county: report.county,
      service_type: report.service_type,
      property_type: report.property_type,
      status: report.status,
      filing_status: report.filing_status,
      filed_at: report.filed_at,
      filing_method: report.filing_method,
      appeal_outcome: report.appeal_outcome,
      delivered_at: report.delivered_at,
      created_at: report.created_at,
      filed_with_proof: view.filing.provenFiled,
      next_action: resolveNextAction(caseInput),
    },
  };
}

export async function listOwnedCases(auth: AppAuthSuccess): Promise<CaseSummary[]> {
  const { data, error } = await auth.supabase
    .from('reports')
    .select(CASE_LIST_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    throw new Error(`Failed to list cases: ${error.message}`);
  }

  const rows = ((data ?? []) as unknown as CaseListRow[]).filter((report) =>
    isReportOwner(report, auth.user)
  );
  const [maps, countyMaps] = await Promise.all([
    loadProofMaps(rows.map((row) => row.id)),
    loadCountyRules(rows),
  ]);

  return rows.map((row) =>
    toSummary(
      row,
      maps.submissions.get(row.id) ?? null,
      maps.photos.get(row.id) ?? [],
      countyRuleForReport(row, countyMaps)
    ).summary
  );
}

export async function loadOwnedReport(
  auth: AppAuthSuccess,
  reportId: string
): Promise<{ report: Report } | { status: 403 | 404; error: string }> {
  const visible = await auth.supabase.from('reports').select('*').eq('id', reportId).maybeSingle();
  const visibleReport = (visible.data ?? null) as Report | null;

  if (visibleReport) {
    if (!isReportOwner(visibleReport, auth.user)) {
      return { status: 403, error: 'Not authorized to view this case' };
    }
    return { report: visibleReport };
  }

  const report = await getReportById(reportId);
  if (!report) {
    return { status: 404, error: 'Case not found' };
  }
  if (!isReportOwner(report, auth.user)) {
    return { status: 403, error: 'Not authorized to view this case' };
  }
  return { report };
}

export async function loadOwnedCaseDetail(
  auth: AppAuthSuccess,
  reportId: string
): Promise<{ detail: CaseDetail; report: ReportWithDetails } | { status: 403 | 404; error: string }> {
  const owned = await loadOwnedReport(auth, reportId);
  if ('status' in owned) return owned;

  const report = await getReportWithDetails(reportId);
  if (!report) {
    return { status: 404, error: 'Case not found' };
  }

  const maps = await loadProofMaps([reportId]);
  const photos = maps.photos.get(reportId) ?? report.photos;
  const submission = maps.submissions.get(reportId) ?? null;
  const countyMaps = await loadCountyRules([report as CaseListRow]);
  const countyRule = countyRuleForReport(report as CaseListRow, countyMaps);
  const proof = proofFromSubmission(submission, photos);
  const { summary, view } = toSummary(report as CaseListRow, submission, photos, countyRule);

  return {
    report,
    detail: {
      ...summary,
      pin: report.pin,
      review_tier: report.review_tier,
      photos_skipped: report.photos_skipped,
      photo_count: report.photos.length,
      has_tax_bill: report.has_tax_bill,
      outcome_reported_at: report.outcome_reported_at,
      actual_savings_cents: report.actual_savings_cents,
      filing_proof: proof,
      deadline: toApiDeadline(view.deadline, countyRule),
      workfile: {
        delivered: report.status === 'delivered',
        pdf_available: Boolean(report.report_pdf_storage_path),
        case_strength_score: report.case_strength_score,
      },
    },
  };
}

export async function loadCaseFilingProof(reportId: string): Promise<DurableFilingProof> {
  const maps = await loadProofMaps([reportId]);
  return proofFromSubmission(maps.submissions.get(reportId) ?? null, maps.photos.get(reportId) ?? []);
}
