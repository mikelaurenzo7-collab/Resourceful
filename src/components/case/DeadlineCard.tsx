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
      className={`rounded-2xl border p-5 ${
        deadline.requiresVerification
          ? 'border-amber-400/25 bg-amber-400/[0.06]'
          : urgent
            ? 'border-red-400/25 bg-red-500/[0.06]'
            : 'border-gold/15 bg-navy-light/30'
      }`}
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold/70">Deadline</p>
      <p className="mt-2 font-display text-2xl text-cream">
        {deadline.date
          ? new Date(deadline.date).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })
          : 'Verify with the county'}
      </p>
      <p className="mt-2 text-sm text-cream/55">{deadline.displayText}</p>
      <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
        <span className="rounded-full border border-gold/20 px-2.5 py-1 text-gold/80">
          {CONFIDENCE_LABEL[deadline.confidence]}
        </span>
        {deadline.daysRemaining != null && (
          <span className="rounded-full border border-cream/10 px-2.5 py-1 text-cream/50">
            {deadline.daysRemaining} day{deadline.daysRemaining === 1 ? '' : 's'} remaining
          </span>
        )}
        {deadline.requiresVerification && (
          <span className="rounded-full border border-amber-300/25 px-2.5 py-1 text-amber-200">
            Confirm before filing
          </span>
        )}
      </div>
    </section>
  );
}
