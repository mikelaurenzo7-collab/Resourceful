'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';

interface CaseBottomNavProps {
  caseId?: string | null;
}

const TABS = [
  { id: 'case', label: 'Case' },
  { id: 'evidence', label: 'Evidence' },
  { id: 'file', label: 'File' },
  { id: 'decision', label: 'Decision' },
] as const;

export default function CaseBottomNav({ caseId }: CaseBottomNavProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get('tab');

  const preview = pathname.startsWith('/preview');
  const hrefFor = (id: (typeof TABS)[number]['id']) => {
    if (id === 'case') return preview ? '/preview/dashboard' : '/dashboard';
    if (!caseId) return preview ? '/preview/dashboard' : '/dashboard';
    if (preview) return `/preview/case?tab=${id}`;
    return `/report/${caseId}?tab=${id}`;
  };

  const isActive = (id: (typeof TABS)[number]['id']) => {
    if (id === 'case') return pathname === '/dashboard' || pathname === '/preview/dashboard';
    if (!pathname.startsWith('/report/') && pathname !== '/preview/case') return false;
    if (id === 'evidence') return activeTab === 'evidence';
    if (id === 'file') return activeTab === 'file';
    return activeTab === 'decision' || activeTab === 'hearing';
  };

  return (
    <nav
      className="md:hidden fixed inset-x-0 bottom-0 z-50 border-t border-paper-rule bg-paper-raised pb-[env(safe-area-inset-bottom)]"
      aria-label="Case navigation"
    >
      <ul className="grid grid-cols-4">
        {TABS.map((tab) => {
          const active = isActive(tab.id);
          return (
            <li key={tab.id}>
              <Link
                href={hrefFor(tab.id)}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 py-2 text-[11px] font-semibold tracking-wide ${
                  active ? 'text-gold-dark' : 'text-ink-muted'
                }`}
              >
                <span
                  className={`h-1 w-6 rounded-full ${active ? 'bg-gold' : 'bg-transparent'}`}
                  aria-hidden="true"
                />
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
