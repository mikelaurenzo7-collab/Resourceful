'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface AppealJourneyProps {
  reportId: string;
  filingStatus: string;
  filedAt: string | null;
  filingMethod: string | null;
  appealOutcome: string | null;
  outcomeReportedAt: string | null;
  deliveredAt: string | null;
  daysSinceDelivery: number;
  confirmationNumber?: string | null;
  trackingNumber?: string | null;
  receiptRecorded?: boolean;
  provenFiled?: boolean;
}

const OUTCOME_LABELS: Record<string, { label: string; color: string }> = {
  won: { label: 'Won', color: 'emerald' },
  lost: { label: 'Lost', color: 'red' },
  pending: { label: 'Pending', color: 'amber' },
  withdrew: { label: 'Withdrew', color: 'slate' },
  didnt_file: { label: "Didn't File", color: 'slate' },
};

const METHOD_LABELS: Record<string, string> = {
  online: 'Online',
  email: 'Email',
  mail: 'Mail',
  in_person: 'In Person',
};

function fmt(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function AppealJourney({
  reportId,
  filingStatus,
  filedAt,
  filingMethod,
  appealOutcome,
  outcomeReportedAt,
  deliveredAt,
  daysSinceDelivery,
  confirmationNumber = null,
  trackingNumber = null,
  receiptRecorded = false,
  provenFiled = false,
}: AppealJourneyProps) {
  const router = useRouter();
  const initiallyClaimed =
    filedAt != null ||
    ['filed', 'hearing_scheduled', 'decision_pending', 'closed'].includes(filingStatus);
  const initiallyProven =
    provenFiled || Boolean(confirmationNumber) || Boolean(trackingNumber) || receiptRecorded;

  const [localFiledAt, setLocalFiledAt] = useState(filedAt);
  const [localFilingMethod, setLocalFilingMethod] = useState(filingMethod);
  const [localFilingStatus, setLocalFilingStatus] = useState(filingStatus);
  const [localClaimed, setLocalClaimed] = useState(initiallyClaimed);
  const [localProven, setLocalProven] = useState(initiallyProven);
  const [localConfirmation, setLocalConfirmation] = useState(confirmationNumber ?? '');
  const [localTracking, setLocalTracking] = useState(trackingNumber ?? '');
  const [localReceipt, setLocalReceipt] = useState(receiptRecorded);
  const [showFilingForm, setShowFilingForm] = useState(false);
  const [showProofForm, setShowProofForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const finalOutcome = appealOutcome != null && appealOutcome !== 'pending';
  const finalOutcomeLabel = appealOutcome
    ? OUTCOME_LABELS[appealOutcome]?.label ?? appealOutcome
    : null;
  const authorityReviewStarted =
    localProven &&
    (['hearing_scheduled', 'decision_pending', 'closed'].includes(localFilingStatus) ||
      appealOutcome === 'pending' ||
      finalOutcome);
  const caseClosed = localFilingStatus === 'closed' || finalOutcome;
  const filingRejected = localFilingStatus === 'rejected' || filingStatus === 'rejected';

  const markClaimed = async (method: string) => {
    setSaving(true);
    setSaveError('');
    const today = new Date().toISOString().substring(0, 10);

    try {
      const res = await fetch(`/api/reports/${reportId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filing_status: 'filed',
          filed_at: today,
          filing_method: method,
        }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error ?? 'Failed to save filing details.');
      }

      setLocalFiledAt(today);
      setLocalFilingMethod(method);
      setLocalFilingStatus('filed');
      setLocalClaimed(true);
      setShowFilingForm(false);
      setShowProofForm(true);
      router.refresh();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const recordProof = async () => {
    const confirmation = localConfirmation.trim();
    const tracking = localTracking.trim();
    if (!confirmation && !tracking && !localReceipt) {
      setSaveError('Record a confirmation number, receipt, or certified-mail tracking event.');
      return;
    }

    setSaving(true);
    setSaveError('');
    try {
      const res = await fetch(`/api/reports/${reportId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmation_number: confirmation || undefined,
          tracking_number: tracking || undefined,
          receipt_recorded: localReceipt,
        }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error ?? 'Failed to save filing proof.');
      }

      setLocalProven(true);
      setShowProofForm(false);
      router.refresh();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const steps = [
    {
      key: 'delivered',
      label: 'Analysis delivered',
      done: true,
      date: deliveredAt ? fmt(deliveredAt) : null,
    },
    {
      key: 'claimed',
      label: 'Submission recorded',
      done: localClaimed,
      date: localFiledAt ? fmt(localFiledAt) : null,
      sub: localFilingMethod ? METHOD_LABELS[localFilingMethod] ?? localFilingMethod : null,
    },
    {
      key: 'filed',
      label: 'Appeal filed',
      done: localProven,
      sub: localProven
        ? localConfirmation || localTracking || (localReceipt ? 'Receipt recorded' : 'Proof on record')
        : localClaimed
          ? 'Needs confirmation or a receipt'
          : null,
    },
    {
      key: 'review',
      label: 'Authority review',
      done: authorityReviewStarted,
      sub: appealOutcome === 'pending' ? 'Decision pending' : null,
    },
    {
      key: 'decision',
      label: 'Decision received',
      done: finalOutcome,
      date: outcomeReportedAt ? fmt(outcomeReportedAt) : null,
      outcome: appealOutcome,
    },
    {
      key: 'closed',
      label: 'Case closed',
      done: caseClosed,
      sub: finalOutcome ? finalOutcomeLabel : null,
    },
  ] as const;

  const firstIncomplete = steps.findIndex((step) => !step.done);
  const outcomeInfo = appealOutcome ? OUTCOME_LABELS[appealOutcome] : null;

  return (
    <div className="card-premium card-static rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-gold/[0.08]">
        <p className="text-[10px] uppercase tracking-[0.2em] font-semibold text-gold/65">
          Filing record
        </p>
        <h3 className="text-sm font-medium text-cream mt-1">
          {filingRejected ? 'Filing rejected — correction required' : 'A date and method do not equal a filed appeal'}
        </h3>
        <p className="text-[11px] text-cream/40 mt-1 leading-relaxed">
          {filingRejected
            ? 'This filing is rejected, not accepted. An upload alone does not prove the authority accepted it.'
            : 'Record confirmation, a receipt, or certified-mail tracking before this case is treated as filed. A packet marked ready is not filed. An upload alone does not prove acceptance.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-gold/[0.08]">
        {steps.map((step, index) => {
          const isCurrent = firstIncomplete === index;
          return (
            <div
              key={step.key}
              className={`px-4 py-4 ${step.done ? 'bg-emerald-950/[0.12]' : isCurrent ? 'bg-gold/[0.035]' : ''}`}
            >
              <div className="flex items-center gap-2 mb-1">
                {step.done ? (
                  <div className="w-4 h-4 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                    <svg className="w-2.5 h-2.5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                ) : isCurrent ? (
                  <div className="w-4 h-4 rounded-full border border-gold/50 bg-gold/10 flex-shrink-0" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-cream/10 flex-shrink-0" />
                )}
                <span className={`text-xs font-medium leading-tight ${
                  step.done ? 'text-emerald-400/80' : isCurrent ? 'text-gold/80' : 'text-cream/25'
                }`}>
                  {step.label}
                </span>
              </div>

              {'date' in step && step.done && step.date && (
                <p className="text-[10px] text-cream/25 pl-6">{step.date}</p>
              )}
              {'sub' in step && step.sub && (
                <p className="text-[10px] text-cream/25 pl-6">{step.sub}</p>
              )}
              {'outcome' in step && step.outcome && outcomeInfo && (
                <p className={`text-[10px] pl-6 font-medium mt-0.5 ${
                  outcomeInfo.color === 'emerald' ? 'text-emerald-400/70'
                    : outcomeInfo.color === 'red' ? 'text-red-400/70'
                      : outcomeInfo.color === 'amber' ? 'text-amber-400/70'
                        : 'text-cream/30'
                }`}>
                  {outcomeInfo.label}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {!localClaimed && !showFilingForm && !finalOutcome && (
        <div className="px-5 py-4 border-t border-gold/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-xs text-cream/55">Submitted the appeal?</p>
            <p className="text-[11px] text-cream/25 mt-0.5">
              Save the date and method first. The appeal is not filed until confirmation or a receipt is recorded.
            </p>
          </div>
          <button
            onClick={() => setShowFilingForm(true)}
            className="text-xs font-medium text-gold hover:text-gold-light transition-colors"
          >
            Record submission →
          </button>
        </div>
      )}

      {!localClaimed && showFilingForm && (
        <div className="px-5 py-4 border-t border-gold/[0.08] space-y-3">
          <p className="text-xs text-cream/45">How was the appeal submitted?</p>
          {saveError && <p className="text-xs text-red-400">{saveError}</p>}
          <div className="flex flex-wrap gap-2">
            {(['online', 'email', 'mail', 'in_person'] as const).map((method) => (
              <button
                key={method}
                onClick={() => markClaimed(method)}
                disabled={saving}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gold/20 text-cream/50 hover:border-gold/40 hover:text-cream/80 transition-all disabled:opacity-40"
              >
                {saving ? 'Saving…' : METHOD_LABELS[method]}
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              setShowFilingForm(false);
              setSaveError('');
            }}
            className="text-[10px] text-cream/25 hover:text-cream/45 transition-colors"
          >
            Cancel
          </button>
        </div>
      )}

      {localClaimed && !localProven && !finalOutcome && (
        <div className="px-5 py-4 border-t border-gold/[0.08] space-y-3">
          <p className="text-xs text-cream/55">Record filing proof</p>
          <p className="text-[11px] text-cream/35 leading-relaxed">
            Date and method are on file. Add a confirmation number, receipt, or certified-mail tracking event
            before this appeal is treated as filed.
          </p>
          {saveError && <p className="text-xs text-red-400">{saveError}</p>}
          {(showProofForm || localClaimed) && (
            <div className="space-y-3">
              <label className="block text-xs text-cream/45">
                Confirmation number
                <input
                  value={localConfirmation}
                  onChange={(event) => setLocalConfirmation(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-gold/15 bg-navy-deep/60 px-3 py-2 text-sm text-cream"
                  placeholder="Portal or county confirmation"
                />
              </label>
              <label className="block text-xs text-cream/45">
                Certified-mail tracking
                <input
                  value={localTracking}
                  onChange={(event) => setLocalTracking(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-gold/15 bg-navy-deep/60 px-3 py-2 text-sm text-cream"
                  placeholder="Tracking number"
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-cream/55">
                <input
                  type="checkbox"
                  checked={localReceipt}
                  onChange={(event) => setLocalReceipt(event.target.checked)}
                />
                I have a filing receipt
              </label>
              <button
                onClick={recordProof}
                disabled={saving}
                className="rounded-lg border border-gold/20 px-4 py-2 text-xs font-semibold text-gold disabled:opacity-40"
              >
                {saving ? 'Saving…' : 'Save filing proof'}
              </button>
            </div>
          )}
        </div>
      )}

      {localProven && !finalOutcome && daysSinceDelivery >= 30 && (
        <div className="px-5 py-4 border-t border-gold/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-xs text-cream/55">
              {appealOutcome === 'pending' ? 'Has the authority issued a decision?' : 'How did the appeal go?'}
            </p>
            <p className="text-[11px] text-cream/25 mt-0.5">Keep the case record current after durable proof is saved.</p>
          </div>
          <a
            href={`/report/${reportId}?tab=decision`}
            className="text-xs font-medium text-gold hover:text-gold-light transition-colors"
          >
            {appealOutcome === 'pending' ? 'Update Decision →' : 'Share Result →'}
          </a>
        </div>
      )}

      {finalOutcome && appealOutcome === 'won' && (
        <div className="px-5 py-4 border-t border-emerald-500/10 bg-emerald-950/10">
          <p className="text-xs text-emerald-400/75 font-medium">
            Appeal won{outcomeReportedAt && ` · final result recorded ${fmt(outcomeReportedAt)}`}
          </p>
        </div>
      )}
    </div>
  );
}
