export const VERIFICATION_TOPICS = [
  'deadline',
  'ownership',
  'filing_authority',
  'source',
  'filing_correction',
] as const;

export type VerificationTopic = (typeof VERIFICATION_TOPICS)[number];
export type VerificationUrgency = 'critical' | 'high' | 'normal';

export interface VerificationTask {
  id: string;
  topic: VerificationTopic;
  title: string;
  detail: string;
  owner: string | null;
  urgency: VerificationUrgency;
  followUp: string;
}

export function formatVerificationOwner(owner: string | null | undefined): string {
  const trimmed = owner?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : 'Unassigned';
}

export function buildVerificationTask(input: {
  id: string;
  topic: VerificationTopic;
  title: string;
  detail: string;
  owner?: string | null;
  urgency: VerificationUrgency;
  followUp: string;
}): VerificationTask {
  const owner = input.owner?.trim() ? input.owner.trim() : null;
  return {
    id: input.id,
    topic: input.topic,
    title: input.title,
    detail: input.detail,
    owner,
    urgency: input.urgency,
    followUp: input.followUp,
  };
}
