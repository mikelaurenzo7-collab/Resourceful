import type { CaseDeadline } from '@/lib/cases';

const CONFIDENCE_LABEL: Record<CaseDeadline['confidence'], string> = {
  high: 'High confidence',
  medium: 'Calculated date',
  low: 'Rule text only',
  unknown: 'Unverified',
};

export default function DeadlineCard({ deadline }: { deadline: CaseDeadline | null }) {
  if (!deadline) return null;

  const urgent = deadline.urgencyLevel === 'critical' || deadline.urgencyLevel === 'urgent';

  return (
    <section
      className={`rounded-file border p-5 ${
        deadline.requiresVerification
          ? 'border-amber-700/30 bg-amber-50'
          : urgent
            ? 'border-red-700/25 bg-red-50'
            : 'border-paper-rule bg-paper-raised'
      }`}
    >
      <p className="rf-kicker">Deadline</p>
      <p className="mt-2 font-display text-2xl text-ink">
        {deadline.date
          ? new Date(deadline.date).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })
          : 'Verify with the county'}
      </p>
      <p className="mt-2 text-sm text-ink-muted">{deadline.displayText}</p>
      <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
        <span className="rf-stamp">{CONFIDENCE_LABEL[deadline.confidence]}</span>
        {deadline.daysRemaining != null && (
          <span className="rounded-sm border border-paper-rule px-2 py-1 text-ink-muted">
            {deadline.daysRemaining} day{deadline.daysRemaining === 1 ? '' : 's'} remaining
          </span>
        )}
        {deadline.requiresVerification && (
          <span className="rounded-sm border border-amber-700/30 px-2 py-1 text-amber-900">
            Confirm before filing
          </span>
        )}
      </div>
    </section>
  );
}
