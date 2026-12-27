import type { CaseTimelineStep } from '@/lib/cases';

const STATUS_CLASS: Record<CaseTimelineStep['status'], string> = {
  complete: 'border-emerald-700/30 bg-emerald-50 text-emerald-800',
  current: 'border-gold/50 bg-gold/15 text-gold-dark',
  upcoming: 'border-paper-rule bg-transparent text-ink-faint',
  blocked: 'border-red-700/30 bg-red-50 text-red-800',
  skipped: 'border-paper-rule bg-paper text-ink-faint',
};

export default function CaseTimeline({ steps }: { steps: CaseTimelineStep[] }) {
  return (
    <section className="rounded-file border border-paper-rule bg-paper-raised p-5">
      <p className="rf-kicker">Case timeline</p>
      <ol className="mt-4 space-y-3">
        {steps.map((step) => (
          <li key={step.id} className="flex gap-3">
            <span
              className={`mt-0.5 inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold ${STATUS_CLASS[step.status]}`}
            >
              {step.status === 'complete' ? '✓' : step.status === 'blocked' ? '!' : '•'}
            </span>
            <div>
              <p className="text-sm font-medium text-ink">{step.title}</p>
              <p className="text-xs leading-relaxed text-ink-muted">{step.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
