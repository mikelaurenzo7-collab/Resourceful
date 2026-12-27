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
    <header className="sticky top-0 z-40 border-b border-paper-rule bg-paper-raised/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/dashboard" className="flex items-center gap-3">
          <div>
            <Wordmark className="text-lg [&_span:last-child]:text-ink" />
            <p className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-gold-dark">{eyebrow}</p>
          </div>
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/start" className="rf-btn rf-btn-primary min-h-10 px-3 py-2 text-sm">
            New case
          </Link>
          <AccountMenu userEmail={userEmail} userInitial={userInitial} />
        </div>
      </div>
    </header>
  );
}
