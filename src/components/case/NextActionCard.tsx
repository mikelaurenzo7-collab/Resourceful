import Link from 'next/link';
import type { CaseNextAction } from '@/lib/cases';

export default function NextActionCard({ action }: { action: CaseNextAction }) {
  return (
    <section className="rounded-2xl border border-gold/20 bg-gold/[0.05] p-5 sm:p-6">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold/70">Next action</p>
      <h2 className="mt-2 font-display text-2xl text-cream">{action.title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-cream/55">{action.description}</p>
      {action.href && (
        <Link
          href={action.href}
          className="mt-4 inline-flex rounded-lg bg-gradient-to-r from-gold-light via-gold to-gold-dark px-4 py-2.5 text-sm font-semibold text-navy-deep"
        >
          {action.blocking ? 'Do this now' : 'Open case'}
        </Link>
      )}
    </section>
  );
}
