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
import {
  buildJourneyCPreviewCase,
  isJourneyCPreviewStateId,
} from '@/lib/design-preview/journey-c-fixture';

export const metadata: Metadata = {
  title: 'Journey C preview',
  robots: { index: false, follow: false },
};

export default function JourneyCPreviewPage({
  params,
}: {
  params: { state: string };
}) {
  if (!isDesignPreviewEnabled()) notFound();
  if (!isJourneyCPreviewStateId(params.state)) notFound();

  const preview = buildJourneyCPreviewCase(params.state);
  const required = preview.gaps.filter((gap) => gap.severity === 'required').length;
  const journey = preview.journey;

  return (
    <main className="case-file min-h-screen pb-24 md:pb-10">
      <p className="bg-navy px-4 py-2 text-center text-xs text-cream">
        Local design preview. This case file is fixture data and does not read production records.
      </p>
      <nav className="sticky top-0 z-40 border-b border-paper-rule bg-paper-raised/95">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/preview/dashboard" className="text-lg">
            <Wordmark className="[&_span:last-child]:text-ink" />
          </Link>
          <span className="text-sm text-ink-muted">Checkout closed</span>
        </div>
      </nav>

      <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
        <section>
          <p className="rf-kicker">Journey C · {preview.headline}</p>
          <h1 className="mt-2 font-display text-3xl text-ink">{preview.propertyAddress}</h1>
          <p className="mt-2 text-sm text-ink-muted">
            {preview.city}, {preview.state} · {preview.township} Township
          </p>
        </section>

        <CaseStatusStrip
          where={preview.propertyAddress}
          nextAction={preview.view.nextAction.title}
          deadline={preview.view.deadline?.date ? preview.view.deadline.date : 'No deadline promised'}
          evidence={required > 0 ? `${required} required` : preview.gaps.length > 0 ? `${preview.gaps.length} open` : 'None outstanding'}
          happensNext={happensNextLabel(preview.view.nextAction.kind)}
        />

        {journey.kind !== 'none' && (
          <section className="rounded-file border border-amber-700/30 bg-amber-50 p-5" role="alert">
            <p className="text-sm font-medium text-amber-950">{journey.headline}</p>
            <p className="mt-2 text-sm text-ink-muted">{journey.message}</p>
            <p className="mt-3 text-sm font-medium text-ink">Checkout stays closed. No payment is collected.</p>
          </section>
        )}

        <NextActionCard action={{ ...preview.view.nextAction, href: `/preview/journey-c/${preview.id}` }} />
        <FilingStatusCard filing={preview.view.filing} />

        <div className="grid gap-4 md:grid-cols-2">
          <DeadlineCard deadline={preview.view.deadline} />
          <EvidenceGapsCard gaps={preview.gaps} />
        </div>

        {preview.view.verificationTasks.map((task) => (
          <VerificationTaskCard key={task.id} task={task} />
        ))}

        <CaseTimeline steps={preview.view.timeline} />
        <CaseLegalNotice counselReviewRequired={journey.kind === 'entity_owner'} />
      </div>

      <Suspense fallback={null}>
        <CaseBottomNav caseId="preview" />
      </Suspense>
    </main>
  );
}
