import Hero from '@/components/landing/Hero';
import HowItWorks from '@/components/landing/HowItWorks';
import FAQ from '@/components/landing/FAQ';
import Footer from '@/components/landing/Footer';
import PricingTable from '@/components/landing/PricingTable';
import FreeFilingDisclosure from '@/components/landing/FreeFilingDisclosure';
import { ServiceJsonLd, FAQJsonLd } from '@/components/seo/JsonLd';
import Link from 'next/link';
import Wordmark from '@/components/ui/Wordmark';
import { buildMetadata } from '@/lib/seo/metadata';
import { formatPrice, getPriceCents } from '@/config/pricing';

export const metadata = buildMetadata({
  title: 'Resourceful | Property Assessment Case Operating System',
  description:
    'Open a case from the assessment notice: check the record, build the evidence, complete the correct filing, prepare for the hearing, and record the decision.',
});

const caseQuestions = [
  { label: 'Where is my case', value: 'One file from the notice to the decision' },
  { label: 'Next action', value: 'The exact step the case still needs' },
  { label: 'Deadline', value: 'A verified date, or a task to confirm it' },
  { label: 'Evidence missing', value: 'Photos, tax bill, and records stay visible' },
  { label: 'What happens next', value: 'Workfile, filing proof, hearing, outcome' },
];

const priceLadder = [
  { name: 'Case Analysis', price: getPriceCents('tax_appeal', 'residential', 'auto') },
  { name: 'Expert Review', price: getPriceCents('tax_appeal', 'residential', 'expert_reviewed') },
  { name: 'Guided Filing', price: getPriceCents('tax_appeal', 'residential', 'guided_filing') },
];

export default function HomePage() {
  return (
    <div className="min-h-screen overflow-x-clip">
      <ServiceJsonLd />
      <FAQJsonLd />

      <nav
        className="fixed inset-x-0 top-0 z-50 border-b border-cream/10 bg-navy-deep/95"
        aria-label="Primary navigation"
      >
        <div className="mx-auto flex h-16 max-w-marketing items-center justify-between px-4 sm:px-6">
          <Link href="/" className="shrink-0 rounded-md focus:outline-none focus:ring-2 focus:ring-gold/50" aria-label="Resourceful home">
            <Wordmark className="text-lg" />
          </Link>
          <div className="flex items-center gap-2 sm:gap-4">
            <Link href="/login" className="rounded-md px-2.5 py-2 text-sm text-cream/70 hover:text-cream">
              Sign in
            </Link>
            <Link href="/start" className="rf-btn rf-btn-primary min-h-10 px-3.5 py-2 text-sm">
              Open a case
            </Link>
          </div>
        </div>
      </nav>

      <main>
        <Hero />

        <section className="border-y border-cream/10 bg-navy" aria-label="Residential price ladder">
          <div className="mx-auto max-w-marketing px-4 py-8 sm:px-6">
            <p className="rf-kicker">Residential tax-appeal prices</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {priceLadder.map((tier) => (
                <article key={tier.name} className="rounded-file border border-gold/20 bg-navy-light/40 p-4">
                  <p className="text-sm text-cream/60">{tier.name}</p>
                  <p className="mt-1 font-display text-3xl text-gold">{formatPrice(tier.price)}</p>
                </article>
              ))}
            </div>
            <p className="mt-3 text-xs text-cream/60">
              A readable tax bill takes 15% off at checkout. The base price, discount, and amount due are shown separately.
            </p>
          </div>
        </section>

        <section className="border-b border-cream/10" aria-label="What every case screen answers">
          <div className="mx-auto grid max-w-marketing gap-4 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-5">
            {caseQuestions.map((item) => (
              <article key={item.label}>
                <p className="rf-kicker">{item.label}</p>
                <p className="mt-2 text-sm leading-relaxed text-cream/75">{item.value}</p>
              </article>
            ))}
          </div>
        </section>

        <FreeFilingDisclosure />
        <HowItWorks />
        <PricingTable />
        <FAQ />

        <section className="mx-auto max-w-marketing px-4 py-16 sm:px-6">
          <div className="rounded-file border border-gold/20 bg-navy-light/40 px-6 py-10 sm:px-10">
            <p className="rf-kicker">Start with the notice</p>
            <h2 className="mt-3 font-display text-3xl text-cream md:text-4xl">
              Open the case before the deadline moves
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-cream/65">
              Enter the property address, review the available public record, and see what the case still needs before choosing a paid service.
            </p>
            <Link href="/start" className="rf-btn rf-btn-primary mt-8">
              Open a case
            </Link>
            <p className="mt-5 max-w-2xl text-xs leading-relaxed text-cream/60">
              Screening does not guarantee appeal eligibility, filing acceptance, a reduced assessment, or tax savings. Unsigned work is an AI-assisted valuation analysis. A packet marked ready is not filed. Representation is not sold at instant checkout.
            </p>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
