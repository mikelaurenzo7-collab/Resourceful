import { createAdminClient } from '@/lib/supabase/admin';
import { createCalibrationEntry } from '@/lib/services/calibration';
import {
  calculateAssessmentReductionCents,
  validateOutcomeSubmission,
  validateWinningAssessmentReduction,
} from '@/lib/outcomes/validation';
import {
  filingStatusForOutcome,
  isAdjudicatedAppealOutcome,
  isFinalAppealOutcome,
  validateOutcomeFilingContext,
  validateOutcomeTransition,
} from '@/lib/outcomes/lifecycle';
import type { PropertyData, Report } from '@/types/database';
import { apiLogger } from '@/lib/logger';

export interface RecordOutcomeInput {
  reportId: string;
  outcome: unknown;
  newAssessedValue: unknown;
  notes: unknown;
  reportedVia: 'dashboard' | 'email_followup' | 'app_api';
}

export interface RecordOutcomeSuccess {
  ok: true;
  status: 200;
  body: {
    success: true;
    outcome: string;
    final: boolean;
    filing_status: string;
    assessment_reduction: number | null;
    assessment_reduction_metric: 'assessed_value';
    savings: number | null;
  };
}

export interface RecordOutcomeFailure {
  ok: false;
  status: number;
  error: string;
}

export type RecordOutcomeResult = RecordOutcomeSuccess | RecordOutcomeFailure;

export async function recordAppealOutcome(input: RecordOutcomeInput): Promise<RecordOutcomeResult> {
  const validation = validateOutcomeSubmission({
    outcome: input.outcome,
    newAssessedValue: input.newAssessedValue,
    notes: input.notes,
  });

  if (!validation.valid || !validation.outcome) {
    return {
      ok: false,
      status: 400,
      error: validation.error ?? 'Invalid outcome submission.',
    };
  }

  const outcome = validation.outcome;
  const newAssessedValue = validation.newAssessedValue ?? null;
  const notes = validation.notes ?? null;

  const adminSupabase = createAdminClient();
  const { data: reportData, error: reportError } = await adminSupabase
    .from('reports')
    .select('*, property_data(*)')
    .eq('id', input.reportId)
    .single();

  if (reportError || !reportData) {
    return { ok: false, status: 404, error: 'Report not found' };
  }

  const report = reportData as Report & { property_data: PropertyData[] };

  if (report.status !== 'delivered') {
    return { ok: false, status: 400, error: 'Can only record outcomes for delivered reports' };
  }

  if (report.service_type !== 'tax_appeal') {
    return {
      ok: false,
      status: 400,
      error: 'Appeal outcomes are available only for tax appeal assignments.',
    };
  }

  const transitionValidation = validateOutcomeTransition(report.appeal_outcome, outcome);
  if (!transitionValidation.valid) {
    return {
      ok: false,
      status: 409,
      error: transitionValidation.error ?? 'Invalid appeal outcome transition.',
    };
  }

  const filingContextValidation = validateOutcomeFilingContext({
    outcome,
    filingStatus: report.filing_status,
    filedAt: report.filed_at,
    filingMethod: report.filing_method,
  });
  if (!filingContextValidation.valid) {
    return {
      ok: false,
      status: 409,
      error: filingContextValidation.error ?? 'Filing details are incomplete.',
    };
  }

  const propertyData = report.property_data?.[0] ?? null;
  let assessmentReductionCents: number | null = null;

  if (outcome === 'won') {
    const reductionValidation = validateWinningAssessmentReduction(
      propertyData?.assessed_value,
      newAssessedValue
    );

    if (!reductionValidation.valid || newAssessedValue == null || propertyData?.assessed_value == null) {
      return {
        ok: false,
        status: 400,
        error: reductionValidation.error ?? 'Winning appeal reduction could not be validated.',
      };
    }

    assessmentReductionCents = calculateAssessmentReductionCents(
      propertyData.assessed_value,
      newAssessedValue
    );
  }

  const now = new Date().toISOString();
  const finalOutcome = isFinalAppealOutcome(outcome);
  const nextFilingStatus = filingStatusForOutcome(outcome, report.filing_status);

  const { error: updateError } = await adminSupabase
    .from('reports')
    .update({
      appeal_outcome: outcome,
      actual_savings_cents: assessmentReductionCents,
      outcome_notes: notes,
      outcome_reported_at: finalOutcome ? now : null,
      outcome_followup_token: finalOutcome ? null : report.outcome_followup_token,
      filing_status: nextFilingStatus,
      appeal_outcome_details: {
        new_assessed_value: newAssessedValue,
        metric: 'assessment_value_reduction',
        status: finalOutcome ? 'final' : 'pending',
        reported_at: now,
        reported_by: 'client',
        reported_via: input.reportedVia,
        previous_outcome: report.appeal_outcome,
      },
    })
    .eq('id', input.reportId);

  if (updateError) {
    apiLogger.error({ err: updateError.message, reportId: input.reportId }, 'Failed to update report outcome');
    return { ok: false, status: 500, error: 'Failed to record outcome' };
  }

  if (isAdjudicatedAppealOutcome(outcome)) {
    try {
      await createCalibrationEntry(input.reportId, adminSupabase);
    } catch (err) {
      apiLogger.error({ err, reportId: input.reportId }, 'Calibration entry failed');
    }
  }

  if (report.county_fips && isAdjudicatedAppealOutcome(outcome)) {
    try {
      const { data: countyOutcomes } = await adminSupabase
        .from('reports')
        .select('appeal_outcome, actual_savings_cents, property_data(assessed_value)')
        .eq('county_fips', report.county_fips)
        .in('appeal_outcome', ['won', 'lost'])
        .not('outcome_reported_at', 'is', null);

      type OutcomeRow = {
        appeal_outcome: string | null;
        actual_savings_cents: number | null;
        property_data: { assessed_value: number | null }[] | { assessed_value: number | null } | null;
      };
      const outcomes = (countyOutcomes ?? []) as unknown as OutcomeRow[];

      if (outcomes.length > 0) {
        const wins = outcomes.filter((row) => row.appeal_outcome === 'won');
        const winRate = wins.length / outcomes.length;

        let averageAssessmentReductionPct: number | null = null;
        if (wins.length > 0) {
          const reductionPcts = wins
            .map((row) => {
              const reductionCents = row.actual_savings_cents ?? 0;
              const property = Array.isArray(row.property_data)
                ? row.property_data[0]
                : row.property_data;
              const assessed = property?.assessed_value ?? 0;
              if (reductionCents > 0 && assessed > 0) {
                return ((reductionCents / 100) / assessed) * 100;
              }
              return null;
            })
            .filter((percentage): percentage is number => percentage != null);

          if (reductionPcts.length > 0) {
            averageAssessmentReductionPct =
              Math.round(
                (reductionPcts.reduce((sum, percentage) => sum + percentage, 0) / reductionPcts.length) *
                  10
              ) / 10;
          }
        }

        await adminSupabase
          .from('county_rules')
          .update({
            success_rate_pct: Math.round(winRate * 100),
            avg_savings_pct: averageAssessmentReductionPct,
            success_rate_source: 'client_reported_adjudicated_outcomes',
          })
          .eq('county_fips', report.county_fips);
      }
    } catch (err) {
      apiLogger.error({ err, countyFips: report.county_fips }, 'County stats update failed');
    }
  }

  const assessmentReduction = assessmentReductionCents != null ? assessmentReductionCents / 100 : null;

  apiLogger.info(
    { outcome, finalOutcome, reportId: input.reportId, assessmentReduction, nextFilingStatus },
    '[outcome] Recorded appeal lifecycle update'
  );

  return {
    ok: true,
    status: 200,
    body: {
      success: true,
      outcome,
      final: finalOutcome,
      filing_status: nextFilingStatus,
      assessment_reduction: assessmentReduction,
      assessment_reduction_metric: 'assessed_value',
      savings: assessmentReduction,
    },
  };
}
