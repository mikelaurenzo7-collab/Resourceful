'use client';

import { useMemo, useState } from 'react';
import { evaluateCookNoticeScreen } from '@/lib/intake/cook-notice-screen';
import { getCookTownshipNames } from '@/lib/jurisdiction/cook-county-forums';

const TOWNSHIPS = getCookTownshipNames();

export default function CookNoticeScreen() {
  const [township, setTownship] = useState('');
  const [pin, setPin] = useState('');
  const [taxYear, setTaxYear] = useState('2026');
  const [assessedValue, setAssessedValue] = useState('');
  const [taxAmount, setTaxAmount] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const result = useMemo(
    () =>
      evaluateCookNoticeScreen({
        township,
        pin,
        taxYear,
        assessedValue,
        taxAmount,
      }),
    [township, pin, taxYear, assessedValue, taxAmount]
  );

  return (
    <section
      className="mt-6 rounded-xl border border-cream/10 bg-navy-light/45 p-5 text-left"
      aria-labelledby="cook-notice-screen-heading"
    >
      <p className="rf-kicker">Cook County notice screen</p>
      <p className="mt-2 text-xs text-gold-light">
        Local screen · notice fields only · no personal details stored
      </p>
      <h2 id="cook-notice-screen-heading" className="mt-2 font-display text-2xl text-cream">
        Screen from the assessment notice
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-cream/65">
        If address lookup is unavailable, a Cook County owner can still enter the notice fields.
        This local screen does not look up Maps or county records, and it does not open a paid case or checkout.
      </p>

      <form
        className="mt-4 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
        }}
      >
        <label className="grid gap-1 text-sm text-cream/70">
          Township
          <select
            value={township}
            onChange={(event) => setTownship(event.target.value)}
            className="min-h-11 rounded-md border border-cream/15 bg-navy-deep px-3 text-cream"
          >
            <option value="">Select the township on the notice</option>
            {TOWNSHIPS.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm text-cream/70">
          PIN
          <input
            value={pin}
            onChange={(event) => setPin(event.target.value)}
            inputMode="numeric"
            placeholder="Notice PIN"
            className="min-h-11 rounded-md border border-cream/15 bg-navy-deep px-3 text-cream"
          />
        </label>
        <label className="grid gap-1 text-sm text-cream/70">
          Tax year
          <input
            value={taxYear}
            onChange={(event) => setTaxYear(event.target.value)}
            inputMode="numeric"
            className="min-h-11 rounded-md border border-cream/15 bg-navy-deep px-3 text-cream"
          />
        </label>
        <label className="grid gap-1 text-sm text-cream/70">
          Assessed value
          <input
            value={assessedValue}
            onChange={(event) => setAssessedValue(event.target.value)}
            inputMode="decimal"
            placeholder="From the notice"
            className="min-h-11 rounded-md border border-cream/15 bg-navy-deep px-3 text-cream"
          />
        </label>
        <label className="grid gap-1 text-sm text-cream/70">
          Annual tax amount (optional)
          <input
            value={taxAmount}
            onChange={(event) => setTaxAmount(event.target.value)}
            inputMode="decimal"
            placeholder="If printed on the notice"
            className="min-h-11 rounded-md border border-cream/15 bg-navy-deep px-3 text-cream"
          />
        </label>
        <button type="submit" className="rf-btn rf-btn-primary mt-1 min-h-11">
          Screen this notice
        </button>
      </form>

      {submitted && (
        <div className="mt-5 space-y-3" role="status">
          <p className="text-sm font-medium text-cream">{result.meritsLabel}</p>
          <p className="text-sm text-cream/70">{result.deadlineLabel}</p>
          <p className="text-sm text-cream/70">{result.costLabel}</p>
          <p className="text-sm text-cream/70">{result.nextStep}</p>
          <p className="text-sm font-medium text-amber-200">Checkout stays closed. No payment is collected.</p>
          {result.missingFields.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-sm text-cream/60">
              {result.missingFields.map((field) => (
                <li key={field}>{field}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
