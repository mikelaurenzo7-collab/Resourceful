'use client';

import { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';

import { useWizard } from '@/components/intake/WizardLayout';
import WeakCaseSaleRefusal from '@/components/intake/WeakCaseSaleRefusal';
import Button from '@/components/ui/Button';
import { caseSaleReadinessFromWizard } from '@/lib/intake/case-sale-readiness';
import {
  buildEvidenceReadiness,
  type EvidenceReadinessItem,
} from '@/lib/intake/evidence-readiness';
import { situationAnswersComplete } from '@/lib/intake/owner-statements';

function statusLabel(item: EvidenceReadinessItem): string {
  switch (item.status) {
    case 'ready':
      return 'Ready';
    case 'later':
      return 'After payment';
    case 'missing':
      return item.level === 'required' ? 'Needed now' : 'Not yet provided';
    default: {
      const exhaustive: never = item.status;
      return exhaustive;
    }
  }
}

function ReadinessGroup({
  title,
  items,
}: {
  title: string;
  items: EvidenceReadinessItem[];
}) {
  if (items.length === 0) return null;

  return (
    <section className="card-premium rounded-xl p-5">
      <h2 className="text-sm font-medium text-cream">{title}</h2>
      <ul className="mt-4 space-y-4">
        {items.map((item) => (
          <li key={item.id} className="border-t border-gold/10 pt-4 first:border-t-0 first:pt-0">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm text-cream">{item.label}</p>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                item.status === 'ready'
                  ? 'bg-emerald-400/10 text-emerald-300'
                  : item.status === 'later'
                    ? 'bg-gold/10 text-gold'
                    : 'bg-amber-400/10 text-amber-200'
              }`}>
                {statusLabel(item)}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-cream/45">{item.why}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function EvidenceReadinessPage() {
  const router = useRouter();
  const { state, setCurrentStep } = useWizard();

  useEffect(() => {
    setCurrentStep(4);
    if (!state.address || !state.serviceType || !state.propertyType) {
      router.push('/start/property');
      return;
    }
    if (!situationAnswersComplete(state)) {
      router.push('/start/situation');
    }
  }, [router, setCurrentStep, state]);

  const review = useMemo(() => buildEvidenceReadiness({
    ...state,
    addressLine1: state.address?.line1 ?? null,
  }), [state]);

  const canContinue = review.blockingMissing.length === 0;
  const saleReadiness = useMemo(() => caseSaleReadinessFromWizard(state), [state]);
  const appealSaleRefused =
    state.serviceType === 'tax_appeal' && canContinue && !saleReadiness.appealSaleAllowed;

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <div className="mb-10 text-center animate-fade-in">
        <span className="mb-3 inline-block text-[11px] font-semibold uppercase tracking-[0.2em] text-gold/70">
          Step 4 — Evidence readiness
        </span>
        <h1 className="font-display text-3xl text-cream">Review what this case still needs</h1>
        <p className="mx-auto mt-3 max-w-lg text-cream/50">
          Required items must be answered before payment. Recommended items strengthen the workfile. Optional items can wait. Owner statements stay labeled until verified.
        </p>
      </div>

      <div className="space-y-4 animate-slide-up">
        <ReadinessGroup title="Required" items={review.required} />
        <ReadinessGroup title="Recommended" items={review.recommended} />
        <ReadinessGroup title="Optional" items={review.optional} />
      </div>

      {appealSaleRefused ? (
        <div className="mt-8 space-y-4">
          <WeakCaseSaleRefusal
            review={saleReadiness}
            onAddNotice={() => router.push('/start/property')}
            onDocumentIssues={() => router.push('/start/situation')}
            onStartOver={() => router.push('/start')}
          />
          <Button variant="secondary" size="lg" onClick={() => router.push('/start/situation')}>
            Back
          </Button>
        </div>
      ) : (
        <>
          <div className="mt-10 flex gap-4">
            <Button variant="secondary" size="lg" onClick={() => router.push('/start/situation')}>
              Back
            </Button>
            <Button size="lg" fullWidth disabled={!canContinue} onClick={() => router.push('/start/payment')}>
              Continue to payment
            </Button>
          </div>
          {!canContinue && (
            <p className="mt-3 text-center text-xs text-amber-200">
              Complete the required answers on the previous step before checkout.
            </p>
          )}
        </>
      )}
    </main>
  );
}
