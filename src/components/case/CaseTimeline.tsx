import type { CaseTimelineStep } from '@/lib/cases';

const STATUS_CLASS: Record<CaseTimelineStep['status'], string> = {
  complete: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300',
  current: 'border-gold/40 bg-gold/10 text-gold',
  upcoming: 'border-cream/10 bg-transparent text-cream/30',
  blocked: 'border-red-400/30 bg-red-500/10 text-red-300',
  skipped: 'border-cream/10 bg-cream/5 text-cream/35',
};

export default function CaseTimeline({ steps }: { steps: CaseTimelineStep[] }) {
  return (
    <section className="rounded-2xl border border-gold/10 bg-navy-light/20 p-5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold/70">Case timeline</p>
      <ol className="mt-4 space-y-3">
        {steps.map((step) => (
          <li key={step.id} className="flex gap-3">
            <span
              className={`mt-0.5 inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold ${STATUS_CLASS[step.status]}`}
            >
              {step.status === 'complete' ? '✓' : step.status === 'blocked' ? '!' : '•'}
            </span>
            <div>
              <p className="text-sm font-medium text-cream">{step.title}</p>
              <p className="text-xs leading-relaxed text-cream/45">{step.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
