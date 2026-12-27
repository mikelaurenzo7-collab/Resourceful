// ─── GET /api/reports/[id]/viewer ─────────────────────────────────────────────
// Returns report data for the in-app viewer. Includes PDF URL, filing guide,
// property data, and county filing info — everything the user needs in one call.
// Auth required: user must own the report (by user_id or email match).

import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { applyRateLimit } from '@/lib/rate-limit';
import type { PropertyData, CountyRule } from '@/types/database';
import { apiLogger } from '@/lib/logger';
import { verifyReportAccessToken } from '@/lib/utils/report-access';

const SIGNED_URL_EXPIRY_SECONDS = 7 * 24 * 60 * 60; // 7 days

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Rate limit: 60 requests per 15 minutes per IP
  const rateLimitResponse = await applyRateLimit(_req, {
    prefix: 'report-viewer',
    limit: 60,
    windowSeconds: 900,
  });
  if (rateLimitResponse) return rateLimitResponse;

  const { id: reportId } = await params;

  if (!reportId) {
    return NextResponse.json({ error: 'Report ID required' }, { status: 400 });
  }

  try {
  const supabase = createAdminClient();
  const accessToken = _req.nextUrl.searchParams.get('token');

  // Fetch report
  const { data: reportData, error: reportError } = await supabase
    .from('reports')
    .select('id, status, user_id, client_email, property_address, city, state, county_fips, county, service_type, review_tier, property_type, report_pdf_storage_path, delivered_at, outcome_reported_at, appeal_outcome, case_strength_score, case_value_at_stake, desired_outcome, pipeline_last_completed_stage, pipeline_error_log, photos_skipped, created_at, pipeline_started_at, pipeline_completed_at, approved_at, filing_status, filed_at, filing_method, actual_savings_cents, has_tax_bill')
    .eq('id', reportId)
    .single();

  if (reportError || !reportData) {
    return NextResponse.json({ error: 'Report not found' }, { status: 404 });
  }

  // Narrowly typed view of the report row. Fields must match the select above —
  // a missing column surfaces as a TS error instead of a silent `undefined`.
  type ReportViewerRow = {
    id: string;
    status: string;
    user_id: string | null;
    client_email: string | null;
    property_address: string;
    city: string | null;
    state: string | null;
    county_fips: string | null;
    county: string | null;
    service_type: string;
    review_tier: string | null;
    property_type: string | null;
    report_pdf_storage_path: string | null;
    delivered_at: string | null;
    outcome_reported_at: string | null;
    appeal_outcome: string | null;
    case_strength_score: number | null;
    case_value_at_stake: number | null;
    desired_outcome: string | null;
    pipeline_last_completed_stage: string | null;
    pipeline_error_log: Record<string, unknown> | null;
    photos_skipped: boolean;
    created_at: string;
    pipeline_started_at: string | null;
    pipeline_completed_at: string | null;
    approved_at: string | null;
    filing_status: string;
    filed_at: string | null;
    filing_method: string | null;
    actual_savings_cents: number | null;
    has_tax_bill: boolean;
  };
  const report = reportData as unknown as ReportViewerRow;

  // ── Authenticate + verify ownership ────────────────────────────────────
  const hasAccessToken = verifyReportAccessToken(accessToken, reportId);
  if (!hasAccessToken) {
    const userSupabase = await createClient();
    const { data: { user } } = await userSupabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const isOwner = report.user_id
      ? report.user_id === user.id
      : report.client_email === user.email;

    if (!isOwner) {
      return NextResponse.json({ error: 'Not authorized to view this report' }, { status: 403 });
    }
  }

  // Only show reports that have been delivered or are in the delivery pipeline
  if (!['delivered', 'approved', 'pending_approval', 'delivering'].includes(report.status)) {
    const statusMessages: Record<string, string> = {
      intake:        'Finish opening this case so evidence collection can start.',
      paid:          'Payment confirmed. Evidence collection is starting.',
      data_pull:     'Collecting property records, comparable sales, and assessment data.',
      photo_pending: 'Property photos are being organized into condition evidence.',
      processing:    'The valuation workfile and filing guidance are being prepared.',
      failed:        'This case hit a processing issue. The team has been notified.',
      rejected:      'Quality review identified items that must be corrected before delivery.',
    };
    return NextResponse.json({
      status: report.status,
      ready: false,
      reportId: report.id,
      propertyAddress: [report.property_address, report.city, report.state].filter(Boolean).join(', '),
      serviceType: report.service_type,
      desiredOutcome: report.desired_outcome,
      photosSkipped: report.photos_skipped,
      hasTaxBill: report.has_tax_bill,
      createdAt: report.created_at,
      pipelineLastCompletedStage: report.pipeline_last_completed_stage,
      pipelineErrorLog: report.pipeline_error_log,
      pipelineStartedAt: report.pipeline_started_at,
      pipelineCompletedAt: report.pipeline_completed_at,
      approvedAt: report.approved_at,
      filingStatus: report.filing_status,
      filedAt: report.filed_at,
      filingMethod: report.filing_method,
      appealOutcome: report.appeal_outcome,
      outcomeReportedAt: report.outcome_reported_at,
      actualSavingsCents: report.actual_savings_cents,
      reviewTier: report.review_tier ?? 'auto',
      deliveredAt: report.delivered_at,
      message: statusMessages[report.status] ?? 'The case workfile is being prepared and reviewed.',
    });
  }

  // Fetch in parallel: property data, narratives (all), county rules, comps (full), photos
  const [propertyResult, narrativesResult, countyResult, compsResult, photosResult] = await Promise.all([
    supabase.from('property_data').select('assessed_value, concluded_value, building_sqft_gross, photo_defect_count, photo_defect_count_significant, photo_impact_dollars, photo_impact_pct, valuation_method').eq('report_id', reportId).single(),
    supabase.from('report_narratives').select('section_name, content').eq('report_id', reportId),
    report.county_fips
      ? supabase.from('county_rules').select('county_name, state_name, appeal_board_name, appeal_board_address, appeal_board_phone, accepts_online_filing, portal_url, accepts_email_filing, filing_email, requires_mail_filing, appeal_deadline_rule, next_appeal_deadline, current_tax_year, assessment_cycle, appeal_form_name, form_download_url, filing_fee_cents, filing_fee_notes, required_documents, filing_steps, hearing_typically_required, hearing_format, hearing_duration_minutes, virtual_hearing_available, virtual_hearing_platform, informal_review_available, informal_review_notes, typical_resolution_weeks_min, typical_resolution_weeks_max, further_appeal_body, pro_se_tips, assessment_ratio_residential, assessment_ratio_commercial, assessment_ratio_industrial, appeal_window_end_month, appeal_window_end_day, authorized_rep_allowed').eq('county_fips', report.county_fips).single()
      : report.county && report.state
        ? supabase.from('county_rules').select('county_name, state_name, appeal_board_name, appeal_board_address, appeal_board_phone, accepts_online_filing, portal_url, accepts_email_filing, filing_email, requires_mail_filing, appeal_deadline_rule, next_appeal_deadline, current_tax_year, assessment_cycle, appeal_form_name, form_download_url, filing_fee_cents, filing_fee_notes, required_documents, filing_steps, hearing_typically_required, hearing_format, hearing_duration_minutes, virtual_hearing_available, virtual_hearing_platform, informal_review_available, informal_review_notes, typical_resolution_weeks_min, typical_resolution_weeks_max, further_appeal_body, pro_se_tips, assessment_ratio_residential, assessment_ratio_commercial, assessment_ratio_industrial, appeal_window_end_month, appeal_window_end_day, authorized_rep_allowed').eq('county_name', report.county).eq('state_abbreviation', report.state).single()
        : Promise.resolve({ data: null, error: null }),
    supabase.from('comparable_sales')
      .select('address, sale_price, sale_date, building_sqft, adjusted_price_per_sqft, distance_miles, net_adjustment_pct, is_distressed_sale, is_weak_comparable')
      .eq('report_id', reportId)
      .order('distance_miles', { ascending: true }),
    supabase.from('photos').select('id').eq('report_id', reportId),
  ]);

  const { data: submissionRow } = await supabase
    .from('form_submissions')
    .select('confirmation_number, submitted_at, submission_status, notes, prefill_data')
    .eq('report_id', reportId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const propertyData = propertyResult.data as PropertyData | null;
  const narrativeRows = (narrativesResult.data ?? []) as { section_name: string; content: string }[];
  const filingGuide = narrativeRows.find(n => n.section_name === 'pro_se_filing_guide')?.content ?? null;
  const countyRule = countyResult.data as CountyRule | null;

  // Concluded value — prefer the pipeline-stored value (includes photo adjustments,
  // cost approach, income approach as applicable). Fall back to recalculating the
  // median adjusted $/sqft × GBA from comps if the stored value is missing.
  interface CompRow {
    address: string | null;
    sale_price: number | null;
    sale_date: string | null;
    building_sqft: number | null;
    adjusted_price_per_sqft: number | null;
    distance_miles: number | null;
    net_adjustment_pct: number | null;
    is_distressed_sale: boolean | null;
    is_weak_comparable: boolean | null;
  }
  const comps = (compsResult.data ?? []) as CompRow[];
  let concludedValue = propertyData?.concluded_value ?? 0;

  if (concludedValue === 0 && comps.length > 0 && propertyData?.building_sqft_gross) {
    const adjustedPrices = comps
      .map((c) => c.adjusted_price_per_sqft)
      .filter((p): p is number => p != null && p > 0)
      .sort((a, b) => a - b);
    if (adjustedPrices.length > 0) {
      const mid = Math.floor(adjustedPrices.length / 2);
      const median =
        adjustedPrices.length % 2 === 0
          ? (adjustedPrices[mid - 1] + adjustedPrices[mid]) / 2
          : adjustedPrices[mid];
      concludedValue = Math.round((median * propertyData.building_sqft_gross) / 1000) * 1000;
    }
  }

  // Generate signed PDF URL
  let pdfUrl: string | null = null;
  if (report.report_pdf_storage_path) {
    const { data: signedUrlData } = await supabase
      .storage
      .from('reports')
      .createSignedUrl(report.report_pdf_storage_path, SIGNED_URL_EXPIRY_SECONDS);
    pdfUrl = signedUrlData?.signedUrl ?? null;
  }

  // Case intelligence
  const caseStrengthScore = report.case_strength_score as number | null ?? null;
  const photoCount = (photosResult.data ?? []).length;
  const compCount = comps.length;
  const qualifiedCompCount = comps.filter((c) => c.is_weak_comparable !== true).length;
  const photoDefectCount = propertyData?.photo_defect_count ?? null;
  const photoDefectCountSignificant = propertyData?.photo_defect_count_significant ?? null;
  const photoImpactDollars = propertyData?.photo_impact_dollars ?? null;
  const photoImpactPct = propertyData?.photo_impact_pct ?? null;
  const valuationMethod = propertyData?.valuation_method ?? null;
  const countyAssessmentRatio = countyRule
    ? (() => {
        switch (report.property_type) {
          case 'commercial':
            return countyRule.assessment_ratio_commercial;
          case 'industrial':
            return countyRule.assessment_ratio_industrial;
          default:
            return countyRule.assessment_ratio_residential;
        }
      })()
    : null;

  const rawAssessedValue = propertyData?.assessed_value ?? 0;
  const assessedValueKnown = rawAssessedValue > 0;
  const estimatedAssessedValue = !assessedValueKnown && countyAssessmentRatio != null && countyAssessmentRatio > 0 && concludedValue > 0
    ? Math.round((concludedValue * countyAssessmentRatio) / 1000) * 1000
    : 0;
  const assessedValue = assessedValueKnown ? rawAssessedValue : estimatedAssessedValue;
  const assessedValueEstimated = !assessedValueKnown && assessedValue > 0;
  const potentialSavings = (report.case_value_at_stake as number | null) ??
    (assessedValueKnown ? Math.max(0, assessedValue - concludedValue) : 0);

  return NextResponse.json({
    ready: true,
    status: report.status,
    reportId: report.id,
    propertyAddress: [report.property_address, report.city, report.state].filter(Boolean).join(', '),
    serviceType: report.service_type,
    desiredOutcome: report.desired_outcome,
    photosSkipped: report.photos_skipped,
    hasTaxBill: report.has_tax_bill,
    createdAt: report.created_at,
    pipelineLastCompletedStage: report.pipeline_last_completed_stage,
    pipelineErrorLog: report.pipeline_error_log,
    pipelineStartedAt: report.pipeline_started_at,
    pipelineCompletedAt: report.pipeline_completed_at,
    approvedAt: report.approved_at,
    filingStatus: report.filing_status,
    filedAt: report.filed_at,
    filingMethod: report.filing_method,
    actualSavingsCents: report.actual_savings_cents,
    formSubmission: submissionRow
      ? {
          confirmationNumber: submissionRow.confirmation_number,
          submittedAt: submissionRow.submitted_at,
          submissionStatus: submissionRow.submission_status,
          notes: submissionRow.notes,
          prefillData: submissionRow.prefill_data,
        }
      : null,
    reviewTier: report.review_tier ?? 'auto',
    assessedValue,
    concludedValue,
    potentialSavings,
    assessedValueKnown,
    assessedValueEstimated,
    countyAssessmentRatio,
    pdfUrl,
    filingGuide,
    deliveredAt: report.delivered_at,
    // Case intelligence
    caseStrengthScore,
    compCount,
    qualifiedCompCount,
    photoCount,
    photoDefectCount,
    photoDefectCountSignificant,
    photoImpactDollars,
    photoImpactPct,
    valuationMethod,
    // Comparable sales (full data for web viewer)
    comparableSales: comps.map(c => ({
      address: c.address,
      salePrice: c.sale_price,
      saleDate: c.sale_date,
      buildingSqft: c.building_sqft,
      adjustedPricePerSqft: c.adjusted_price_per_sqft,
      distanceMiles: c.distance_miles,
      netAdjustmentPct: c.net_adjustment_pct,
      isDistressedSale: c.is_distressed_sale,
      isWeakComparable: c.is_weak_comparable,
    })),
    // Narrative sections (all except filing guide, which is separate)
    narratives: narrativeRows
      .filter(n => n.section_name !== 'pro_se_filing_guide')
      .map(n => ({ sectionName: n.section_name, content: n.content })),
    // County filing info
    outcomeReportedAt: report.outcome_reported_at ?? null,
    appealOutcome: report.appeal_outcome ?? null,
    countyFips: report.county_fips,
    county: countyRule ? {
      name: countyRule.county_name,
      state: countyRule.state_name,
      appealBoardName: countyRule.appeal_board_name,
      appealBoardAddress: countyRule.appeal_board_address,
      appealBoardPhone: countyRule.appeal_board_phone,
      acceptsOnlineFiling: countyRule.accepts_online_filing,
      portalUrl: countyRule.portal_url,
      acceptsEmailFiling: countyRule.accepts_email_filing,
      filingEmail: countyRule.filing_email,
      requiresMailFiling: countyRule.requires_mail_filing,
      appealDeadlineRule: countyRule.appeal_deadline_rule,
      nextAppealDeadline: countyRule.next_appeal_deadline,
      currentTaxYear: countyRule.current_tax_year,
      assessmentCycle: countyRule.assessment_cycle,
      appealFormName: countyRule.appeal_form_name,
      formDownloadUrl: countyRule.form_download_url,
      filingFeeCents: countyRule.filing_fee_cents,
      filingFeeNotes: countyRule.filing_fee_notes,
      requiredDocuments: countyRule.required_documents,
      filingSteps: countyRule.filing_steps,
      hearingTypicallyRequired: countyRule.hearing_typically_required,
      appealWindowEndMonth: countyRule.appeal_window_end_month,
      appealWindowEndDay: countyRule.appeal_window_end_day,
      authorizedRepAllowed: countyRule.authorized_rep_allowed,
      hearingFormat: countyRule.hearing_format,
      hearingDurationMinutes: countyRule.hearing_duration_minutes,
      virtualHearingAvailable: countyRule.virtual_hearing_available,
      virtualHearingPlatform: countyRule.virtual_hearing_platform,
      informalReviewAvailable: countyRule.informal_review_available,
      informalReviewNotes: countyRule.informal_review_notes,
      typicalResolutionWeeksMin: countyRule.typical_resolution_weeks_min,
      typicalResolutionWeeksMax: countyRule.typical_resolution_weeks_max,
      furtherAppealBody: countyRule.further_appeal_body,
      proSeTips: countyRule.pro_se_tips,
    } : null,
  });
  } catch (err) {
    apiLogger.error({ err: err instanceof Error ? err.message : err, reportId }, 'Error fetching report viewer data');
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
