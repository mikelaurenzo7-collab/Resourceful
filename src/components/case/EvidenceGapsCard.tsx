import type { EvidenceGap } from '@/lib/cases/evidence-gaps';

export default function EvidenceGapsCard({ gaps }: { gaps: EvidenceGap[] }) {
  return (
    <section className="rounded-file border border-paper-rule bg-paper-raised p-5">
      <p className="rf-kicker">Evidence still needed</p>
      {gaps.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">No outstanding evidence tasks on this case.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {gaps.map((gap) => (
            <li key={gap.id} className="rounded-md border border-paper-rule bg-paper p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-ink">{gap.title}</p>
                <span
                  className={`rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                    gap.severity === 'required'
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-navy/5 text-ink-muted'
                  }`}
                >
                  {gap.severity}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{gap.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
