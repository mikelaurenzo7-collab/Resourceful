import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import CaseDashboardView from '@/components/case/CaseDashboardView';
import { isDesignPreviewEnabled } from '@/lib/design-preview/enabled';
import { buildDesignPreviewCase } from '@/lib/design-preview/fixture';

export const metadata: Metadata = {
  title: 'Preview case file',
  robots: { index: false, follow: false },
};

export default function PreviewDashboardPage() {
  if (!isDesignPreviewEnabled()) notFound();

  const preview = buildDesignPreviewCase();
  const view = {
    ...preview.view,
    nextAction: { ...preview.view.nextAction, href: '/preview/case' },
  };

  return (
    <CaseDashboardView
      userEmail="owner@example.com"
      userInitial="O"
      preview
      current={{
        id: preview.id,
        propertyAddress: preview.propertyAddress,
        locationLine: `${preview.city}, ${preview.state}`,
        serviceLabel: preview.serviceLabel,
        createdAtLabel: 'Dec 2, 2026',
        view,
        gaps: preview.gaps,
        deliveredTaxAppeal: true,
        daysSinceDelivery: 22,
        filingStatus: preview.filingStatus,
        filedAt: null,
        filingMethod: null,
        appealOutcome: null,
        outcomeReportedAt: null,
        deliveredAt: '2026-12-05T16:30:00Z',
      }}
      history={[
        {
          id: 'preview-earlier',
          propertyAddress: '90 Oak Street',
          locationLine: 'Austin, TX',
          serviceLabel: 'Pre-purchase review',
          createdAtLabel: 'Aug 14, 2026',
          view,
        },
      ]}
    />
  );
}
