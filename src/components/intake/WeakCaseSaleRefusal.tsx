'use client';

import Button from '@/components/ui/Button';
import type { CaseSaleReadiness } from '@/lib/intake/case-sale-readiness';

export default function WeakCaseSaleRefusal({
  review,
  onAddNotice,
  onDocumentIssues,
  onStartOver,
}: {
  review: CaseSaleReadiness;
  onAddNotice: () => void;
  onDocumentIssues: () => void;
  onStartOver: () => void;
}) {
  return (
    <section
      role="alert"
      className="rounded-xl border border-amber-500/25 bg-amber-500/[0.055] px-5 py-5"
    >
      <p className="text-sm font-medium text-amber-200">Tax-appeal sale refused</p>
      <p className="mt-2 text-sm leading-relaxed text-cream/70">{review.why}</p>

      <div className="mt-5">
        <h2 className="text-sm font-medium text-cream">Assumptions</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-cream/60">
          {review.assumptions.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="mt-5">
        <h2 className="text-sm font-medium text-cream">Missing evidence</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-cream/60">
          {review.missingEvidence.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="mt-5">
        <h2 className="text-sm font-medium text-cream">Useful next step</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-cream/60">
          {review.nextSteps.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Button variant="secondary" size="lg" onClick={onAddNotice}>
          Add assessment notice
        </Button>
        <Button variant="secondary" size="lg" onClick={onDocumentIssues}>
          Document condition
        </Button>
        <Button variant="ghost" size="lg" onClick={onStartOver}>
          Return to intake start
        </Button>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-cream/60">
        Appeal and filing checkout stay closed for this case. An Independent Value Workfile, if you want one, is a separate product started from intake and is not a tax appeal.
      </p>
    </section>
  );
}
