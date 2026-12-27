import { formatPrice, getPriceCents } from '@/config/pricing';

const prices = [
  { name: 'Case Analysis', price: getPriceCents('tax_appeal', 'residential', 'auto') },
  { name: 'Expert Review', price: getPriceCents('tax_appeal', 'residential', 'expert_reviewed') },
  { name: 'Guided Filing', price: getPriceCents('tax_appeal', 'residential', 'guided_filing') },
];

export default function FreeFilingDisclosure() {
  return (
    <section className="border-b border-cream/10 bg-navy" aria-labelledby="free-filing-heading">
      <div className="mx-auto max-w-marketing px-4 py-10 sm:px-6">
        <p className="rf-kicker">Official filing stays available</p>
        <h2 id="free-filing-heading" className="mt-3 font-display text-3xl text-cream md:text-4xl">
          A Cook County owner can file without hiring Resourceful
        </h2>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-cream/70">
          Official Cook County Assessor and Board of Review filing can be free. An owner can use those forums without paying Resourceful.
        </p>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <article className="rounded-file border border-gold/20 bg-navy-light/40 p-5">
            <h3 className="text-sm font-medium text-cream">Cook County Assessor SmartFile</h3>
            <p className="mt-2 text-sm leading-relaxed text-cream/70">
              The Assessor states that filing an appeal is free and can be done online. The owner does not need to hire anyone.
            </p>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-cream/60">
              <li>
                <a
                  href="https://www.cookcountyassessoril.gov/appeals"
                  className="text-gold underline hover:text-gold-light"
                  rel="noreferrer"
                  target="_blank"
                >
                  Overview of How Appeals Work
                </a>
              </li>
              <li>
                <a
                  href="https://www.cookcountyassessoril.gov/online-appeals"
                  className="text-gold underline hover:text-gold-light"
                  rel="noreferrer"
                  target="_blank"
                >
                  File an Appeal Online
                </a>
              </li>
              <li>
                <a
                  href="https://www.cookcountyassessoril.gov/assessment-calendar-and-deadlines"
                  className="text-gold underline hover:text-gold-light"
                  rel="noreferrer"
                  target="_blank"
                >
                  Assessment and Appeal Calendar
                </a>
              </li>
            </ul>
          </article>

          <article className="rounded-file border border-gold/20 bg-navy-light/40 p-5">
            <h3 className="text-sm font-medium text-cream">Cook County Board of Review</h3>
            <p className="mt-2 text-sm leading-relaxed text-cream/70">
              The Board states that filing is free. An individual owner may file for property titled in that owner’s name. A consultant may not represent a homeowner at the Board.
            </p>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-cream/60">
              <li>
                <a
                  href="https://www.cookcountyboardofreview.com/about/frequently-asked-questions"
                  className="text-gold underline hover:text-gold-light"
                  rel="noreferrer"
                  target="_blank"
                >
                  Board of Review FAQ
                </a>
              </li>
              <li>
                <a
                  href="https://appeals.cookcountyboardofreview.com/"
                  className="text-gold underline hover:text-gold-light"
                  rel="noreferrer"
                  target="_blank"
                >
                  Board of Review portal
                </a>
              </li>
              <li>
                <a
                  href="https://www.cookcountyboardofreview.com/assessment-appeals/residential"
                  className="text-gold underline hover:text-gold-light"
                  rel="noreferrer"
                  target="_blank"
                >
                  Residential appeals
                </a>
              </li>
            </ul>
          </article>
        </div>

        <div className="mt-6 rounded-file border border-gold/20 bg-navy-deep/40 p-5">
          <h3 className="text-sm font-medium text-cream">What Resourceful does, and what it costs</h3>
          <p className="mt-2 text-sm leading-relaxed text-cream/70">
            Resourceful organizes the notice, public record, comparable evidence, condition notes, limitations, and the next permitted step in one case file. Residential tax-appeal prices are {prices.map((tier) => `${formatPrice(tier.price)} ${tier.name}`).join(', ')}. A readable tax bill takes 15% off at checkout. These are upfront fees. They are due whether or not an assessment later changes.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-cream/70">
            A weak case will not be sold a tax appeal. Checkout stays closed when a township window is closed or unpublished, when an entity owner would need an attorney at the Board of Review, or when the deadline is unverified.
          </p>
        </div>
      </div>
    </section>
  );
}
