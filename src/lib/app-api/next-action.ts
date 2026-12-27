// ─── Customer next-action mapping ────────────────────────────────────────────
// /api/app/v1 uses the shared case model so web and iOS return the same next action.

import { buildCaseView } from '@/lib/cases';
import type { CaseNextAction as SharedCaseNextAction, CaseViewInput } from '@/lib/cases';

export interface CaseNextAction {
  code: SharedCaseNextAction['kind'];
  title: string;
  description: string;
  href: string | null;
  blocking: boolean;
}

export function toApiNextAction(action: SharedCaseNextAction): CaseNextAction {
  return {
    code: action.kind,
    title: action.title,
    description: action.description,
    href: action.href,
    blocking: action.blocking,
  };
}

/**
 * Resolve the customer next action from the shared case view model.
 */
export function resolveNextAction(input: CaseViewInput): CaseNextAction {
  return toApiNextAction(buildCaseView(input).nextAction);
}
