import { calculateDeadline, type DeadlineInfo } from '@/lib/utils/deadline-calculator';
import type { CaseCountyRuleInput, CaseDeadline, CaseDeadlineConfidence } from './types';

function confidenceForSource(source: DeadlineInfo['source']): CaseDeadlineConfidence {
  switch (source) {
    case 'exact':
      return 'high';
    case 'calculated':
      return 'medium';
    case 'rule_text':
      return 'low';
    case 'unknown':
      return 'unknown';
    default: {
      const exhaustive: never = source;
      return exhaustive;
    }
  }
}

export function buildCaseDeadline(
  countyRule: CaseCountyRuleInput | null | undefined
): CaseDeadline {
  const info = calculateDeadline(countyRule ?? null);
  const confidence = confidenceForSource(info.source);
  const requiresVerification = info.deadline == null || confidence === 'low' || confidence === 'unknown';

  return {
    date: info.deadline,
    daysRemaining: info.daysRemaining,
    confidence,
    source: info.source,
    urgencyLevel: info.urgencyLevel,
    displayText: info.displayText,
    requiresVerification,
  };
}
