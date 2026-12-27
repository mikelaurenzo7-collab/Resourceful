'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import CookNoticeScreen from '@/components/landing/CookNoticeScreen';

interface ParsedAddress {
  line1: string;
  city: string;
  state: string;
  zip: string;
  county: string;
}

interface AddressSuggestion {
  formattedAddress: string;
  streetNumber: string | null;
  route: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  county: string | null;
  latitude: number;
  longitude: number;
}

interface RecordCheckResult {
  recordFound: boolean;
  assessedValue?: number | null;
  taxAmount?: number | null;
  assessmentYear?: string | number | null;
  countyName?: string | null;
  appealDeadlineRule?: string | null;
  message: string;
}

function formatDollar(value: number | null | undefined): string {
  if (!value || value <= 0) return 'Not available';
  return `$${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export default function Hero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordAbortRef = useRef<AbortController | null>(null);

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isSearching, setIsSearching] = useState(false);
  const [address, setAddress] = useState<ParsedAddress | null>(null);
  const [record, setRecord] = useState<RecordCheckResult | null>(null);
  const [recordLoading, setRecordLoading] = useState(false);

  const fetchSuggestions = useCallback(async (value: string) => {
    if (value.trim().length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    try {
      const response = await fetch(`/api/address-search?q=${encodeURIComponent(value.trim())}`);
      if (!response.ok) throw new Error('Address search unavailable');
      const data = await response.json();
      const nextSuggestions = (data.suggestions ?? []) as AddressSuggestion[];
      setSuggestions(nextSuggestions);
      setShowSuggestions(nextSuggestions.length > 0);
    } catch {
      setSuggestions([]);
      setShowSuggestions(false);
    } finally {
      setIsSearching(false);
    }
  }, []);

  const checkRecord = useCallback(async (selectedAddress: ParsedAddress) => {
    recordAbortRef.current?.abort();
    const controller = new AbortController();
    recordAbortRef.current = controller;

    setRecordLoading(true);
    setRecord(null);
    try {
      const response = await fetch('/api/valuation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: selectedAddress.line1,
          city: selectedAddress.city,
          state: selectedAddress.state,
          county: selectedAddress.county || undefined,
        }),
        signal: controller.signal,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? 'Property record check unavailable');
      }
      setRecord(data as RecordCheckResult);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setRecord({
        recordFound: false,
        message: 'The public-record check is temporarily unavailable. You can still start a case with your tax bill or parcel number.',
      });
    } finally {
      if (!controller.signal.aborted) setRecordLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(query), 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [fetchSuggestions, query]);

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  useEffect(() => () => recordAbortRef.current?.abort(), []);

  const selectAddress = (suggestion: AddressSuggestion) => {
    const line1 = [suggestion.streetNumber, suggestion.route].filter(Boolean).join(' ');
    const parsed: ParsedAddress = {
      line1: line1 || suggestion.formattedAddress,
      city: suggestion.city ?? '',
      state: suggestion.state ?? '',
      zip: suggestion.zip ?? '',
      county: suggestion.county ?? '',
    };

    setQuery(suggestion.formattedAddress);
    setAddress(parsed);
    setSuggestions([]);
    setShowSuggestions(false);
    setActiveIndex(-1);
    void checkRecord(parsed);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => (current - 1 + suggestions.length) % suggestions.length);
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      selectAddress(suggestions[activeIndex]);
    } else if (event.key === 'Escape') {
      setShowSuggestions(false);
      setActiveIndex(-1);
    }
  };

  const ctaHref = address
    ? `/start?address=${encodeURIComponent(JSON.stringify(address))}`
    : '/start';

  return (
    <section className="relative overflow-hidden bg-navy-deep">
      <div className="relative z-10 mx-auto grid max-w-marketing gap-10 px-4 pb-16 pt-24 sm:px-6 sm:pb-20 sm:pt-28 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
        <div>
          <p className="rf-kicker">Property assessment case file</p>

          <h1 className="mt-4 max-w-3xl font-display text-[2.15rem] leading-[1.12] tracking-tight text-cream sm:text-5xl">
            Keep the whole assessment case{' '}
            <span className="italic text-gold-light">in one file.</span>
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-cream/70 sm:text-lg">
            Resourceful takes the owner from the assessment notice to evidence, the correct filing,
            hearing preparation, and a recorded decision. The workfile is reviewed before delivery,
            and a packet marked ready is not filed.
          </p>

          <div className="mt-8 max-w-xl">
            <div ref={containerRef} className="relative">
              <label htmlFor="hero-property-address" className="sr-only">
                Property address
              </label>
              <svg
                className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gold/70"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 16.657 13.414 20.9a2 2 0 0 1-2.827 0l-4.244-4.243a8 8 0 1 1 11.314 0Z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 11a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
              </svg>
              <input
                id="hero-property-address"
                type="text"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setAddress(null);
                  setRecord(null);
                  setActiveIndex(-1);
                }}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                onKeyDown={handleKeyDown}
                placeholder="Enter the property address"
                className="min-h-12 w-full rounded-md border border-cream/15 bg-navy-light/70 py-3.5 pl-12 pr-4 text-base text-cream placeholder:text-cream/60 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30"
                autoComplete="off"
                role="combobox"
                aria-controls={showSuggestions ? 'hero-address-listbox' : undefined}
                aria-expanded={showSuggestions}
                aria-autocomplete="list"
                aria-activedescendant={activeIndex >= 0 ? `hero-suggestion-${activeIndex}` : undefined}
              />
              <p className="mt-2 text-left text-xs text-cream/60">
                {isSearching ? 'Searching public records…' : 'Public-record check. This does not open a paid case.'}
              </p>

              {showSuggestions && suggestions.length > 0 && (
                <ul
                  id="hero-address-listbox"
                  className="absolute z-50 mt-2 w-full overflow-hidden rounded-xl border border-gold/20 bg-navy-deep/95 text-left shadow-xl backdrop-blur-sm"
                  role="listbox"
                >
                  {suggestions.map((suggestion, index) => (
                    <li key={`${suggestion.formattedAddress}-${index}`}>
                      <button
                        id={`hero-suggestion-${index}`}
                        type="button"
                        className={`w-full border-b border-gold/5 px-4 py-3 text-left text-sm text-cream transition-colors last:border-0 ${
                          index === activeIndex ? 'bg-gold/15' : 'hover:bg-gold/10'
                        }`}
                        onMouseDown={() => selectAddress(suggestion)}
                        onMouseEnter={() => setActiveIndex(index)}
                        role="option"
                        aria-selected={index === activeIndex}
                      >
                        {suggestion.formattedAddress}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <CookNoticeScreen />

            {(recordLoading || record) && (
              <div className="mt-4 rounded-xl border border-cream/[0.1] bg-navy-light/55 p-5 text-left shadow-lg">
                {recordLoading ? (
                  <div className="flex items-center gap-3 text-sm text-cream/60" role="status">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-gold/30 border-t-gold" />
                    Checking available assessment records…
                  </div>
                ) : record?.recordFound ? (
                  <>
                    <div className="mb-4 flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-300/80">
                          Public record found
                        </p>
                        <p className="mt-1 text-sm text-cream/55">
                          {record.countyName ?? address?.county ?? 'County record'}
                          {record.assessmentYear ? ` · ${record.assessmentYear} assessment` : ''}
                        </p>
                      </div>
                      <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-xs text-emerald-200">
                        Screening only
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-cream/[0.07] bg-navy-deep/35 p-4">
                        <p className="text-[11px] uppercase tracking-wider text-cream/35">Recorded assessment</p>
                        <p className="mt-1 font-display text-2xl text-cream">{formatDollar(record.assessedValue)}</p>
                      </div>
                      <div className="rounded-lg border border-cream/[0.07] bg-navy-deep/35 p-4">
                        <p className="text-[11px] uppercase tracking-wider text-cream/35">Recorded annual tax</p>
                        <p className="mt-1 font-display text-2xl text-cream">{formatDollar(record.taxAmount)}</p>
                      </div>
                    </div>
                    <p className="mt-4 text-xs leading-relaxed text-cream/45">{record.message}</p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-cream">A complete public record was not confirmed.</p>
                    <p className="mt-1 text-xs leading-relaxed text-cream/50">{record?.message}</p>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="mt-7">
            <Link href={ctaHref} className="rf-btn rf-btn-primary px-8">
              Open a case
            </Link>
            <p className="mt-3 max-w-xl text-[11px] leading-relaxed text-cream/60">
              Screening does not guarantee appeal eligibility, a reduced assessment, or tax savings.
              Filing rules and deadlines vary by jurisdiction.
            </p>
          </div>
        </div>

        <aside className="rounded-file border border-gold/20 bg-navy-light/45 p-5" aria-label="Sample case file">
          <p className="rf-kicker">Sample case file</p>
          <h2 className="mt-2 font-display text-2xl text-cream">1842 Willow Creek Drive</h2>
          <p className="mt-1 text-sm text-cream/55">Austin, TX · Tax appeal</p>
          <dl className="mt-5 space-y-3 text-sm">
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gold">Where is my case</dt>
              <dd className="mt-1 text-cream">Workfile delivered. Packet ready, not filed.</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gold">Next action</dt>
              <dd className="mt-1 text-cream">File the protest in your own name.</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gold">Deadline</dt>
              <dd className="mt-1 text-cream">May 15, 2027 · confirm with the county</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gold">Evidence missing</dt>
              <dd className="mt-1 text-cream">Hearing exhibits still recommended</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gold">What happens next</dt>
              <dd className="mt-1 text-cream">Record a confirmation number or receipt after filing.</dd>
            </div>
          </dl>
        </aside>
      </div>
    </section>
  );
}
