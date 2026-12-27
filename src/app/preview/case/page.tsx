import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import Wordmark from '@/components/ui/Wordmark';
import CaseBottomNav from '@/components/case/CaseBottomNav';
import CaseLegalNotice from '@/components/case/CaseLegalNotice';
import CaseStatusStrip from '@/components/case/CaseStatusStrip';
import CaseTimeline from '@/components/case/CaseTimeline';
import DeadlineCard from '@/components/case/DeadlineCard';
import EvidenceGapsCard from '@/components/case/EvidenceGapsCard';
import FilingStatusCard from '@/components/case/FilingStatusCard';
import NextActionCard from '@/components/case/NextActionCard';
import VerificationTaskCard from '@/components/case/VerificationTaskCard';
import { happensNextLabel } from '@/lib/cases';
import { isDesignPreviewEnabled } from '@/lib/design-preview/enabled';
import { buildDesignPreviewCase } from '@/lib/design-preview/fixture';
import { formatCalendarDate } from '@/lib/utils/calendar-date';

export const metadata: Metadata = {
  title: 'Preview case workspace',
  robots: { index: false, follow: false },
};

function formatDollar(value: number): string {
  return `$${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export default function PreviewCasePage() {
  if (!isDesignPreviewEnabled()) notFound();

  const preview = buildDesignPreviewCase();
  const required = preview.gaps.filter((gap) => gap.severity === 'required').length;

  return (
    <main className="case-file min-h-screen pb-24 md:pb-10">
      <p className="bg-navy px-4 py-2 text-center text-xs text-cream">
        Local design preview. This case file is fixture data and does not read production records.
      </p>
      <nav className="sticky top-0 z-40 border-b border-paper-rule bg-paper-raised/95">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/preview/dashboard" className="text-lg">
              <Wordmark className="[&_span:last-child]:text-ink" />
            </Link>
            <Link href="/preview/dashboard" className="text-sm text-ink-muted hover:text-ink">
              Case file
            </Link>
          </div>
          <span className="rf-btn rf-btn-primary min-h-10 whitespace-nowrap px-3 py-2 text-sm">Workfile</span>
        </div>
      </nav>

      <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
        <section>
          <p className="rf-kicker">Tax appeal case</p>
          <h1 className="mt-2 font-display text-3xl text-ink">{preview.propertyAddress}</h1>
          <p className="mt-2 text-sm text-ink-muted">
            {preview.city}, {preview.state} · {preview.workfileLabel}
          </p>
        </section>

        <CaseStatusStrip
          where={preview.propertyAddress}
          nextAction={preview.view.nextAction.title}
          deadline={
            preview.view.deadline?.date
              ? formatCalendarDate(preview.view.deadline.date, { month: 'short', day: 'numeric' })
              : 'Verify with county'
          }
          evidence={required > 0 ? `${required} required` : preview.gaps.length > 0 ? `${preview.gaps.length} open` : 'None outstanding'}
          happensNext={happensNextLabel(preview.view.nextAction.kind)}
        />

        <div className="grid grid-cols-3 gap-1 rounded-md border border-paper-rule bg-paper-raised p-1 sm:flex sm:flex-wrap" role="tablist" aria-label="Case sections">
          {['Overview', 'Evidence', 'Workfile', 'File', 'Hearing', 'Decision'].map((tab, index) => (
            <span
              key={tab}
              className={`rounded-md px-2 py-2 text-center text-sm font-medium sm:px-3 ${
                index === 0 ? 'bg-gold/20 text-gold-dark' : 'text-ink-muted'
              }`}
            >
              {tab}
            </span>
          ))}
        </div>

        <NextActionCard action={{ ...preview.view.nextAction, href: '/preview/case' }} />
        <FilingStatusCard filing={preview.view.filing} />
        {preview.view.verificationTasks.map((task) => (
          <VerificationTaskCard key={task.id} task={task} />
        ))}

        <div className="grid gap-4 md:grid-cols-2">
          <DeadlineCard deadline={preview.view.deadline} />
          <EvidenceGapsCard gaps={preview.gaps} />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-file border border-paper-rule bg-paper-raised p-4">
            <p className="text-[10px] uppercase tracking-widest text-ink-muted">Assessed value</p>
            <p className="mt-2 font-display text-2xl text-ink">{formatDollar(preview.assessedValue)}</p>
          </div>
          <div className="rounded-file border border-gold/30 bg-paper-raised p-4">
            <p className="text-[10px] uppercase tracking-widest text-gold-dark">Concluded value</p>
            <p className="mt-2 font-display text-2xl text-gold-dark">{formatDollar(preview.concludedValue)}</p>
          </div>
          <div className="rounded-file border border-emerald-700/20 bg-emerald-50 p-4">
            <p className="text-[10px] uppercase tracking-widest text-emerald-800">Potential reduction</p>
            <p className="mt-2 font-display text-2xl text-emerald-800">{formatDollar(preview.potentialSavings)}</p>
          </div>
        </div>

        <section className="rounded-file border border-paper-rule bg-paper-raised p-5">
          <p className="rf-kicker">Evidence on file</p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <p className="text-2xl text-ink">{preview.photoCount}</p>
              <p className="text-xs text-ink-muted">Photos</p>
            </div>
            <div>
              <p className="text-2xl text-ink">5</p>
              <p className="text-xs text-ink-muted">Comparable sales</p>
            </div>
            <div>
              <p className="text-2xl text-ink">2</p>
              <p className="text-xs text-ink-muted">Condition issues</p>
            </div>
            <div>
              <p className="text-2xl text-ink">Yes</p>
              <p className="text-xs text-ink-muted">Tax bill</p>
            </div>
          </div>
        </section>

        <section className="rounded-file border border-amber-700/25 bg-amber-50 p-5">
          <p className="text-sm font-medium text-amber-950">A packet marked ready is not filed.</p>
          <p className="mt-2 text-sm text-ink-muted">
            File in your own name unless representation authority is verified. After submitting, record a confirmation number, receipt, or certified-mail tracking event.
          </p>
        </section>

        <CaseTimeline steps={preview.view.timeline} />
        <CaseLegalNotice />
      </div>

      <Suspense fallback={null}>
        <CaseBottomNav caseId="preview" />
      </Suspense>
    </main>
  );
}
