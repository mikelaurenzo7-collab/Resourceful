import Link from 'next/link';
import AccountMenu from '@/components/dashboard/AccountMenu';
import Wordmark from '@/components/ui/Wordmark';

interface CaseAppHeaderProps {
  userEmail: string;
  userInitial: string;
  eyebrow?: string;
}

export default function CaseAppHeader({
  userEmail,
  userInitial,
  eyebrow = 'Case file',
}: CaseAppHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-gold/[0.08] bg-navy-deep/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/dashboard" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-gold-light to-gold-dark shadow-gold">
            <span className="text-sm font-bold text-navy-deep">R</span>
          </div>
          <div>
            <Wordmark className="font-display text-lg text-cream" />
            <p className="text-[10px] uppercase tracking-[0.18em] text-gold/60">{eyebrow}</p>
          </div>
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href="/start"
            className="inline-flex items-center rounded-lg bg-gradient-to-r from-gold-light via-gold to-gold-dark px-3 py-2 text-sm font-semibold text-navy-deep"
          >
            New case
          </Link>
          <AccountMenu userEmail={userEmail} userInitial={userInitial} />
        </div>
      </div>
    </header>
  );
}
