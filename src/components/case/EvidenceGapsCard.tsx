import type { EvidenceGap } from '@/lib/cases/evidence-gaps';

export default function EvidenceGapsCard({ gaps }: { gaps: EvidenceGap[] }) {
  return (
    <section className="rounded-2xl border border-gold/10 bg-navy-light/25 p-5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold/70">Evidence still needed</p>
      {gaps.length === 0 ? (
        <p className="mt-3 text-sm text-cream/50">No outstanding evidence tasks on this case.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {gaps.map((gap) => (
            <li key={gap.id} className="rounded-xl border border-cream/10 bg-navy-deep/40 p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-cream">{gap.title}</p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                    gap.severity === 'required'
                      ? 'bg-amber-400/10 text-amber-200'
                      : 'bg-cream/5 text-cream/40'
                  }`}
                >
                  {gap.severity}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-cream/45">{gap.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
