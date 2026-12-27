'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  useWizard,
  PROPERTY_ISSUES,
  PropertyIssueIcon,
} from '@/components/intake/WizardLayout';
import Button from '@/components/ui/Button';
import {
  PREVIOUS_APPEAL_OUTCOMES,
  YEARS_OWNED_OPTIONS,
  isIncomeLikeProperty,
  situationAnswersComplete,
} from '@/lib/intake/owner-statements';

export default function SituationPage() {
  const router = useRouter();
  const { state, updateState, setCurrentStep } = useWizard();

  useEffect(() => {
    setCurrentStep(3);
    if (!state.address) router.push('/start/property');
  }, [setCurrentStep, state.address, router]);

  const toggleIssue = (id: string) => {
    const current = state.propertyIssues;
    if (current.includes(id)) {
      updateState({ propertyIssues: current.filter((i) => i !== id) });
    } else {
      updateState({ propertyIssues: [...current, id] });
    }
  };

  const isTaxAppeal = state.serviceType === 'tax_appeal';
  const incomeLike = isIncomeLikeProperty(state.propertyType);
  const canContinue = situationAnswersComplete(state);

  return (
    <main className="max-w-3xl mx-auto px-6 py-12">
      <div className="text-center mb-10 animate-fade-in">
        <span className="inline-block text-[11px] font-semibold tracking-[0.2em] text-gold/70 uppercase mb-3">
          Step 3 — Property Condition
        </span>
        <h1 className="font-display text-3xl text-cream mb-3">
          {isTaxAppeal ? 'Document Your Property' : 'Property Condition'}
        </h1>
        <p className="text-cream/50 max-w-lg mx-auto">
          {isTaxAppeal
            ? 'Select conditions that may affect marketability, records, or appeal evidence. Documented issues help reviewers decide what is supportable.'
            : 'Select known issues so the case can organize the facts, limitations, and any review needs.'}
        </p>
      </div>

      {/* Context questions for tax appeals */}
      {isTaxAppeal && (
        <div className="space-y-6 mb-10 animate-slide-up">
          <div className="card-premium rounded-xl p-5" role="radiogroup" aria-label="Who owns this property?">
            <p className="text-sm text-cream mb-3" id="ownership-kind-label">Who owns this property?</p>
            <div className="flex flex-col gap-3 sm:flex-row" aria-labelledby="ownership-kind-label">
              {[
                { value: 'individual' as const, label: 'An individual owner' },
                { value: 'entity' as const, label: 'An LLC, trust, or other entity' },
                { value: 'unknown' as const, label: 'I am not sure' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={state.ownershipKind === opt.value}
                  onClick={() => updateState({ ownershipKind: opt.value })}
                  className={`flex-1 rounded-lg px-4 py-2.5 text-sm border transition-all ${
                    state.ownershipKind === opt.value
                      ? 'border-gold/60 bg-gold/10 text-gold'
                      : 'border-gold/10 text-cream/50 hover:border-gold/30'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {state.ownershipKind === 'entity' && (
              <p className="text-xs text-cream/40 mt-2">
                An entity owner at the Cook County Board of Review cannot use individual-owner self-filing. That case is routed for qualified counsel review.
              </p>
            )}
            {state.ownershipKind === 'unknown' && (
              <p className="text-xs text-cream/40 mt-2">
                Ownership stays unverified. Resourceful will assign a verification task and will not guess the filing path.
              </p>
            )}
          </div>

          {/cook/i.test(state.address?.county ?? '') && (
            <div className="card-premium rounded-xl p-5">
              <label htmlFor="township" className="text-sm text-cream mb-3 block">Cook County township</label>
              <input
                id="township"
                value={state.township}
                onChange={(event) => updateState({ township: event.target.value })}
                placeholder="Bloom, Lake, Oak Park…"
                className="w-full rounded-lg border border-gold/15 bg-navy-light px-4 py-3 text-sm text-cream placeholder:text-cream/25 focus:border-gold/40 focus:outline-none"
              />
              <p className="text-xs text-cream/40 mt-2">
                Township windows are stored separately. A closed or unpublished window cannot support a deadline promise.
              </p>
            </div>
          )}

          {/* Owner occupied */}
          <div className="card-premium rounded-xl p-5" role="radiogroup" aria-label="Do you live in this property?">
            <p className="text-sm text-cream mb-3" id="owner-occupied-label">Do you live in this property?</p>
            <div className="flex gap-3" aria-labelledby="owner-occupied-label">
              {[
                { value: true, label: 'Yes, owner-occupied' },
                { value: false, label: 'No, investment / rental' },
              ].map((opt) => (
                <button
                  key={String(opt.value)}
                  role="radio"
                  aria-checked={state.ownerOccupied === opt.value}
                  onClick={() => updateState({ ownerOccupied: opt.value })}
                  className={`flex-1 rounded-lg px-4 py-2.5 text-sm border transition-all ${
                    state.ownerOccupied === opt.value
                      ? 'border-gold/60 bg-gold/10 text-gold'
                      : 'border-gold/10 text-cream/50 hover:border-gold/30'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {state.ownerOccupied !== null && (
              <p className="text-xs text-cream/30 mt-2">
                {state.ownerOccupied
                  ? 'Owner occupancy can affect exemption review, records, and evidence organization.'
                  : 'Investment properties may require income, lease, vacancy, and market evidence when available.'}
              </p>
            )}
          </div>

          {/* Years owned */}
          <div className="card-premium rounded-xl p-5" role="radiogroup" aria-label="How long have you owned the property?">
            <p className="text-sm text-cream mb-3" id="years-owned-label">How long have you owned the property?</p>
            <div className="flex gap-3 flex-wrap" aria-labelledby="years-owned-label">
              {YEARS_OWNED_OPTIONS.map((period) => (
                <button
                  key={period.value}
                  role="radio"
                  aria-checked={state.yearsOwned === period.value}
                  onClick={() => updateState({ yearsOwned: period.value })}
                  className={`rounded-lg px-4 py-2.5 text-sm border transition-all ${
                    state.yearsOwned === period.value
                      ? 'border-gold/60 bg-gold/10 text-gold'
                      : 'border-gold/10 text-cream/50 hover:border-gold/30'
                  }`}
                >
                  {period.label}
                </button>
              ))}
            </div>
          </div>

          {/* Previous appeal */}
          <div className="card-premium rounded-xl p-5" role="radiogroup" aria-label="Have you appealed your property taxes before?">
            <p className="text-sm text-cream mb-3" id="previous-appeal-label">Have you appealed your property taxes before?</p>
            <div className="flex gap-3" aria-labelledby="previous-appeal-label">
              {[
                { value: true, label: 'Yes' },
                { value: false, label: 'No, this is my first time' },
              ].map((opt) => (
                <button
                  key={String(opt.value)}
                  role="radio"
                  aria-checked={state.previousAppeal === opt.value}
                  onClick={() => updateState({ previousAppeal: opt.value })}
                  className={`flex-1 rounded-lg px-4 py-2.5 text-sm border transition-all ${
                    state.previousAppeal === opt.value
                      ? 'border-gold/60 bg-gold/10 text-gold'
                      : 'border-gold/10 text-cream/50 hover:border-gold/30'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {state.previousAppeal === true && (
            <div className="card-premium rounded-xl p-5 space-y-4">
              <p className="text-sm text-cream">Tell us about the prior appeal</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="previous-appeal-year" className="mb-1.5 block text-sm text-cream/60">Appeal year</label>
                  <input
                    id="previous-appeal-year"
                    inputMode="numeric"
                    maxLength={4}
                    value={state.previousAppealYear}
                    onChange={(event) => updateState({ previousAppealYear: event.target.value.replace(/\D/g, '').slice(0, 4) })}
                    placeholder="2025"
                    className="w-full rounded-lg border border-gold/15 bg-navy-light px-4 py-3 text-sm text-cream placeholder:text-cream/25 focus:border-gold/40 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="previous-appeal-reference" className="mb-1.5 block text-sm text-cream/60">
                    Docket or reference <span className="text-cream/30">(optional)</span>
                  </label>
                  <input
                    id="previous-appeal-reference"
                    value={state.previousAppealReference}
                    onChange={(event) => updateState({ previousAppealReference: event.target.value })}
                    placeholder="Board docket or confirmation"
                    className="w-full rounded-lg border border-gold/15 bg-navy-light px-4 py-3 text-sm text-cream placeholder:text-cream/25 focus:border-gold/40 focus:outline-none"
                  />
                </div>
              </div>
              <div role="radiogroup" aria-label="Prior appeal outcome">
                <p className="mb-2 text-sm text-cream/60">Reported outcome</p>
                <div className="flex flex-wrap gap-2">
                  {PREVIOUS_APPEAL_OUTCOMES.map((outcome) => (
                    <button
                      key={outcome.value}
                      type="button"
                      role="radio"
                      aria-checked={state.previousAppealOutcome === outcome.value}
                      onClick={() => updateState({ previousAppealOutcome: outcome.value })}
                      className={`rounded-lg px-3 py-2 text-sm border ${
                        state.previousAppealOutcome === outcome.value
                          ? 'border-gold/60 bg-gold/10 text-gold'
                          : 'border-gold/10 text-cream/50'
                      }`}
                    >
                      {outcome.label}
                    </button>
                  ))}
                </div>
              </div>
              <YesNoQuestion
                label="Do you still have the prior decision or evidence packet?"
                value={state.previousAppealEvidenceAvailable}
                onChange={(value) => updateState({ previousAppealEvidenceAvailable: value })}
              />
            </div>
          )}

          {state.propertyType === 'residential' && state.ownerOccupied === true && (
            <YesNoQuestion
              label="Have you claimed a homestead or similar occupancy exemption?"
              value={state.homesteadExemptionClaimed}
              onChange={(value) => updateState({ homesteadExemptionClaimed: value })}
            />
          )}

          {state.propertyType === 'residential' && state.ownerOccupied === false && (
            <YesNoQuestion
              label="Do you have a lease, rent record, or vacancy note for this property?"
              value={state.leaseEvidenceAvailable}
              onChange={(value) => updateState({ leaseEvidenceAvailable: value })}
            />
          )}

          {state.yearsOwned === 'less_than_1' && (
            <YesNoQuestion
              label="Do you have the recent purchase price or closing statement?"
              value={state.recentPurchasePriceAvailable}
              onChange={(value) => updateState({ recentPurchasePriceAvailable: value })}
            />
          )}

          {incomeLike && (
            <div className="card-premium rounded-xl p-5 space-y-4">
              <p className="text-sm text-cream">Occupancy owner statements</p>
              <p className="text-xs text-cream/40">
                These figures stay labeled as owner-reported until a rent roll, lease, or public record corroborates them.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <PercentField
                  id="occupancy-pct"
                  label="Occupied percentage"
                  value={state.occupancyPct}
                  onChange={(value) => updateState({ occupancyPct: value })}
                />
                <PercentField
                  id="vacancy-pct"
                  label="Vacant percentage"
                  value={state.vacancyPct}
                  onChange={(value) => updateState({ vacancyPct: value })}
                />
                <CountField
                  id="unit-count"
                  label="Unit count"
                  value={state.unitCount}
                  onChange={(value) => updateState({ unitCount: value })}
                />
                <CountField
                  id="tenant-count"
                  label="Tenant count"
                  value={state.tenantCount}
                  onChange={(value) => updateState({ tenantCount: value })}
                />
              </div>
              <YesNoQuestion
                label="Is a rent roll or lease roster available?"
                value={state.rentRollAvailable}
                onChange={(value) => updateState({ rentRollAvailable: value })}
              />
            </div>
          )}
        </div>
      )}

      {/* Property issues grid */}
      <div className="mb-6">
        <h2 className="text-sm font-medium text-cream/70 mb-1">
          {isTaxAppeal
            ? 'What issues does your property have?'
            : 'Any known issues?'}
        </h2>
        <p className="text-xs text-cream/40 mb-4">
          Select all that apply. Each issue becomes part of the evidence checklist.
          {isTaxAppeal && " We'll show what to photograph in the next step."}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-slide-up">
        {PROPERTY_ISSUES.map((issue) => {
          const isSelected = state.propertyIssues.includes(issue.id);
          return (
            <button
              key={issue.id}
              onClick={() => toggleIssue(issue.id)}
              className={`text-left rounded-xl p-4 border transition-all duration-200 ${
                isSelected
                  ? 'border-gold/50 bg-gold/10'
                  : 'border-gold/10 bg-navy-light/30 hover:border-gold/25'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className={`mt-0.5 ${isSelected ? 'text-gold' : 'text-cream/45'}`}>
                  <PropertyIssueIcon issue={issue} />
                </span>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${isSelected ? 'text-gold' : 'text-cream'}`}>
                    {issue.label}
                  </p>
                  <p className="text-xs text-cream/40 mt-0.5 leading-relaxed">{issue.description}</p>
                </div>
                <div
                  className={`w-5 h-5 rounded border-2 flex-shrink-0 flex items-center justify-center transition-all ${
                    isSelected ? 'border-gold bg-gold' : 'border-cream/20'
                  }`}
                >
                  {isSelected && (
                    <svg className="w-3 h-3 text-navy-deep" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Additional notes */}
      <div className="mt-8">
        <label className="block text-sm text-cream/60 mb-2">
          Anything else our analysts should know? <span className="text-cream/30">(optional)</span>
        </label>
        <textarea
          value={state.additionalNotes}
          onChange={(e) => updateState({ additionalNotes: e.target.value })}
          placeholder={
            isTaxAppeal
              ? 'Example: the assessor record may overstate living area, recent similar sales appear lower, or condition has changed since the last assessment.'
              : 'Example: the roof was replaced in 2020, the basement floods during heavy rain, or the analysis needs a specific effective date.'
          }
          rows={3}
          className="w-full rounded-lg bg-navy-light border border-gold/15 px-4 py-3 text-sm text-cream placeholder-cream/25 focus:outline-none focus:border-gold/40 focus:ring-1 focus:ring-gold/20 resize-none"
        />
        <p className="text-xs text-cream/25 mt-1.5">Details are treated as leads until supported by records, photos, calculations, or review.</p>
      </div>

      {/* Selected issues summary */}
      {state.propertyIssues.length > 0 && (
        <div className="mt-6 rounded-xl border border-gold/15 bg-gold/5 p-4">
          <p className="text-xs text-gold/70 mb-2">
            {state.propertyIssues.length} issue{state.propertyIssues.length !== 1 ? 's' : ''} selected
            {isTaxAppeal && ' - these will be carried into the evidence checklist'}
          </p>
          <div className="flex flex-wrap gap-2">
            {state.propertyIssues.map((id) => {
              const issue = PROPERTY_ISSUES.find((i) => i.id === id);
              return issue ? (
                <span key={id} className="inline-flex items-center gap-1.5 rounded-full border border-gold/20 bg-gold/10 px-3 py-1 text-xs text-cream/70">
                  <PropertyIssueIcon issue={issue} className="h-3.5 w-3.5 text-gold/65" />
                  {issue.label}
                </span>
              ) : null;
            })}
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex gap-4 mt-10 pt-2">
        <Button variant="secondary" size="lg" onClick={() => router.push('/start/property')}>
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16l-4-4m0 0l4-4m-4 4h18" />
          </svg>
          Back
        </Button>
        <Button size="lg" fullWidth disabled={!canContinue} onClick={() => router.push('/start/evidence')}>
          Continue
          <svg className="w-5 h-5 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
          </svg>
        </Button>
      </div>
      {isTaxAppeal && !canContinue && (
        <p className="mt-3 text-center text-xs text-cream/40">
          Answer occupancy, ownership duration, and prior appeal questions before reviewing evidence readiness.
        </p>
      )}
    </main>
  );
}

function YesNoQuestion({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean | null;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="card-premium rounded-xl p-5" role="radiogroup" aria-label={label}>
      <p className="mb-3 text-sm text-cream">{label}</p>
      <div className="flex gap-3">
        {[
          { value: true, label: 'Yes' },
          { value: false, label: 'No' },
        ].map((option) => (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onChange(option.value)}
            className={`flex-1 rounded-lg border px-4 py-2.5 text-sm ${
              value === option.value
                ? 'border-gold/60 bg-gold/10 text-gold'
                : 'border-gold/10 text-cream/50'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function PercentField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm text-cream/60">{label}</label>
      <input
        id={id}
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/[^0-9.]/g, ''))}
        placeholder="0-100"
        className="w-full rounded-lg border border-gold/15 bg-navy-light px-4 py-3 text-sm text-cream placeholder:text-cream/25 focus:border-gold/40 focus:outline-none"
      />
    </div>
  );
}

function CountField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm text-cream/60">
        {label} <span className="text-cream/30">(optional)</span>
      </label>
      <input
        id={id}
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, ''))}
        className="w-full rounded-lg border border-gold/15 bg-navy-light px-4 py-3 text-sm text-cream placeholder:text-cream/25 focus:border-gold/40 focus:outline-none"
      />
    </div>
  );
}
