import { createAdminClient } from '@/lib/supabase/admin';
import { getReportById, getReportWithDetails, type ReportWithDetails } from '@/lib/repository/reports';
import type { AppAuthSuccess } from '@/lib/supabase/request-auth';
import type { CountyRule, FormSubmission, Photo, Report } from '@/types/database';
import { isReportOwner } from './ownership';
import {
  FILING_RECEIPT_CAPTION,
  parseFilingProofNotes,
  type DurableFilingProof,
  type FilingProofRecord,
} from './filing-proof';
import { resolveNextAction, type CaseNextAction } from './next-action';

export const CASE_LIST_COLUMNS =
  'id, user_id, client_email, status, service_type, property_type, property_address, city, state, county, county_fips, ' +
  'pipeline_error_log, photos_skipped, created_at, delivered_at, filing_status, filed_at, filing_method, ' +
  'appeal_outcome, outcome_reported_at, actual_savings_cents';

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

type CaseListRow = Pick<
  Report,
  | 'id'
  | 'user_id'
  | 'client_email'
  | 'status'
  | 'service_type'
  | 'property_type'
  | 'property_address'
  | 'city'
  | 'state'
  | 'county'
  | 'county_fips'
  | 'pipeline_error_log'
  | 'photos_skipped'
  | 'created_at'
  | 'delivered_at'
  | 'filing_status'
  | 'filed_at'
  | 'filing_method'
  | 'appeal_outcome'
  | 'outcome_reported_at'
  | 'actual_savings_cents'
>;

function proofFromSubmission(
  submission: Pick<FormSubmission, 'confirmation_number' | 'notes'> | null,
  photos: Array<Pick<Photo, 'caption' | 'storage_path'>>
): DurableFilingProof {
  const fromNotes = parseFilingProofNotes(submission?.notes);
  const receiptPhoto = photos.find((photo) => photo.caption === FILING_RECEIPT_CAPTION);
  return {
    confirmationNumber: submission?.confirmation_number ?? fromNotes.confirmationNumber,
    receiptStoragePath: fromNotes.receiptStoragePath ?? receiptPhoto?.storage_path ?? null,
  };
}

function filingProofRecord(
  report: Pick<Report, 'filing_status' | 'filed_at' | 'filing_method'>,
  proof: DurableFilingProof
): FilingProofRecord {
  return {
    filingStatus: report.filing_status,
    filedAt: report.filed_at,
    filingMethod: report.filing_method,
    confirmationNumber: proof.confirmationNumber,
    receiptStoragePath: proof.receiptStoragePath,
  };
}

async function loadProofMaps(reportIds: string[]): Promise<{
  submissions: Map<string, Pick<FormSubmission, 'report_id' | 'confirmation_number' | 'notes'>>;
  photos: Map<string, Array<Pick<Photo, 'report_id' | 'caption' | 'storage_path'>>>;
  photoCounts: Map<string, number>;
}> {
  const submissions = new Map<string, Pick<FormSubmission, 'report_id' | 'confirmation_number' | 'notes'>>();
  const photos = new Map<string, Array<Pick<Photo, 'report_id' | 'caption' | 'storage_path'>>>();
  const photoCounts = new Map<string, number>();

  if (reportIds.length === 0) {
    return { submissions, photos, photoCounts };
  }

  const admin = createAdminClient();
  const [{ data: submissionRows }, { data: photoRows }] = await Promise.all([
    admin
      .from('form_submissions')
      .select('report_id, confirmation_number, notes')
      .in('report_id', reportIds),
    admin.from('photos').select('report_id, caption, storage_path').in('report_id', reportIds),
  ]);

  for (const row of (submissionRows ?? []) as Array<
    Pick<FormSubmission, 'report_id' | 'confirmation_number' | 'notes'>
  >) {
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

async function toSummary(
  report: CaseListRow,
  proof: DurableFilingProof,
  photoCount: number
): Promise<CaseSummary> {
  const filingProof = filingProofRecord(report, proof);
  const nextAction = resolveNextAction({
    status: report.status,
    serviceType: report.service_type,
    filingStatus: report.filing_status,
    filedAt: report.filed_at,
    filingMethod: report.filing_method,
    appealOutcome: report.appeal_outcome,
    photosSkipped: report.photos_skipped,
    photoCount,
    pipelineErrorLog: report.pipeline_error_log,
    filingProof,
  });

  return {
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
    filed_with_proof: Boolean(
      filingProof.filedAt &&
        filingProof.filingMethod &&
        (filingProof.confirmationNumber || filingProof.receiptStoragePath)
    ),
    next_action: nextAction,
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
  const maps = await loadProofMaps(rows.map((row) => row.id));

  return Promise.all(
    rows.map((row) =>
      toSummary(
        row,
        proofFromSubmission(maps.submissions.get(row.id) ?? null, maps.photos.get(row.id) ?? []),
        maps.photoCounts.get(row.id) ?? 0
      )
    )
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

async function loadCountyDeadline(report: Report): Promise<CaseDeadline> {
  const admin = createAdminClient();
  let countyRule: Pick<CountyRule, 'next_appeal_deadline' | 'appeal_deadline_rule'> | null = null;

  if (report.county_fips) {
    const { data } = await admin
      .from('county_rules')
      .select('next_appeal_deadline, appeal_deadline_rule')
      .eq('county_fips', report.county_fips)
      .maybeSingle();
    countyRule = data as Pick<CountyRule, 'next_appeal_deadline' | 'appeal_deadline_rule'> | null;
  }

  if (!countyRule && report.county && report.state) {
    const { data } = await admin
      .from('county_rules')
      .select('next_appeal_deadline, appeal_deadline_rule')
      .eq('county_name', report.county)
      .eq('state_abbreviation', report.state)
      .maybeSingle();
    countyRule = data as Pick<CountyRule, 'next_appeal_deadline' | 'appeal_deadline_rule'> | null;
  }

  if (countyRule?.next_appeal_deadline) {
    return {
      date: countyRule.next_appeal_deadline,
      rule: countyRule.appeal_deadline_rule,
      confidence: 'county_rule',
    };
  }

  return {
    date: null,
    rule: countyRule?.appeal_deadline_rule ?? null,
    confidence: 'unverified',
  };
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
  const proof = proofFromSubmission(
    maps.submissions.get(reportId) ?? null,
    maps.photos.get(reportId) ?? report.photos
  );
  const summary = await toSummary(report, proof, report.photos.length);
  const deadline = await loadCountyDeadline(report);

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
      deadline,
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
