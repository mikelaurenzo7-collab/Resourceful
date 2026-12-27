import Link from 'next/link';
import type { CaseNextAction } from '@/lib/cases';

export default function NextActionCard({ action }: { action: CaseNextAction }) {
  return (
    <section className="rounded-file border border-gold/35 bg-gold/10 p-5 sm:p-6">
      <p className="rf-kicker">Next action</p>
      <h2 className="mt-2 font-display text-2xl text-ink">{action.title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">{action.description}</p>
      {action.href && (
        <Link href={action.href} className="rf-btn rf-btn-primary mt-4">
          {action.blocking ? 'Do this now' : 'Open case'}
        </Link>
      )}
    </section>
  );
}
