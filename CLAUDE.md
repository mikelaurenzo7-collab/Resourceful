# Resourceful — CLAUDE.md

## What This Is

Resourceful is a property-assessment **case operating system**. The customer buys a guided case file, not an auto-delivered nationwide PDF. The durable journey is:

1. Check the assessment, deadline, and jurisdiction.
2. Build source-labeled evidence, including owner photos and measurements.
3. Review an AI-assisted valuation workfile and the next supported action.
4. Complete the correct filing in the owner's name, or enter a separately reviewed handoff.
5. Prepare for the hearing.
6. Record filing proof, the decision, granted value, and savings.

The web app is the system of record for marketing, checkout, long-form review, and admin. Dashboard states, tasks, deadlines, submissions, and outcomes matter more than PDF volume.

## Delivery Model — Dashboard-First

Case status, workfiles, filing packets, confirmations, hearing dates, and outcomes live on the customer dashboard and `/report/[id]`. PDF downloads generate fresh signed URLs on demand.

**Pipeline flow:**

1. Stages 1-7 collect evidence and assemble the workfile.
2. The case routes to admin for quality review (`pending_approval`).
3. Admin approval is required before customer release. Stage 8 is not unattended auto-delivery.
4. If the owner opted in, a notification email links to the case page, not the PDF itself.
5. If email fails, the case remains available on the dashboard. Email is non-fatal.

**Outcome collection (calibration feedback loop):**

- After delivery, follow-up asks how the appeal went.
- Owners can report outcomes from the case page.
- Outcomes feed calibration (predicted vs actual values) and county-level stats.
- A packet marked ready is not filed. Filing requires durable proof.

## Jurisdiction Rule

Launch is county-first. Do not treat schema coverage as nationwide checkout.

- No county-specific logic is hardcoded in application code.
- County and state behavior comes from versioned `county_rules` data: assessment ratios, appeal board names, filing deadlines, form names, hearing formats, and representative authority.
- Unknown deadlines, forms, authority, or filing rules fail closed and create a verification task.
- The data-router may use county-specific adapters via `county_rules.assessor_api_url`. ATTOM is a licensed data source, not ground truth.

## Tech Stack

- Next.js 14 App Router, TypeScript strict mode
- Supabase (Postgres, Storage, Auth) — RLS on every table
- OpenAI Responses API
  - GPT-5.6 Sol: valuation, narrative, filing, vision, and document analysis
  - GPT-5.6 Terra: research
  - GPT-5.6 Luna: extraction and classification
- ATTOM and approved public/licensed sources for property data
- Google Maps, with transitional Azure Maps and Mapillary coverage
- Stripe for payments, Resend for transactional email
- React-PDF for governed workfile assembly
- Deployed on Vercel

Do not configure Anthropic, Gemini, or Groq as the product brand or runtime path.

## AI Architecture — OpenAI-First

All model identifiers live in `src/config/ai.ts` via env vars:

- `AI_MODELS.PRIMARY` — GPT-5.6 Sol
- `AI_MODELS.RESEARCH` — GPT-5.6 Terra
- `AI_MODELS.FAST` — GPT-5.6 Luna
- `AI_MODELS.VISION` — GPT-5.6 Sol
- `AI_MODELS.DOCUMENT` — GPT-5.6 Sol

The model may advocate only within the evidence. It may not manufacture comps, adjustments, defects, deadlines, market statistics, inspection findings, or representative authority.

@.claude/rules/ai-conventions.md

## Key Conventions

- All AI model identifiers: `AI_MODELS.*` from `src/config/ai.ts`
- All database queries: typed repository functions in `src/lib/repository/`
- All external API calls: typed service modules in `src/lib/services/`
- All prices: `PRICING` constants from `src/config/pricing.ts`
- All env vars: documented in `.env.example`, never hardcoded
- Residential introductory prices: $49 / $149 / $199. Representation stays off instant checkout.

## Commands

- `pnpm dev` — start development server
- `pnpm build` — production build
- `pnpm lint` — ESLint check
- `pnpm check` — full quality gate
- `supabase db push` — push schema changes
- `supabase gen types typescript` — regenerate TypeScript types from schema

## Data Trust Hierarchy — CRITICAL

County assessment data is not trustworthy. ATTOM sources from county records. If a county is wrong, ATTOM inherits that same bad data.

- **Pre-payment valuation**: conservative statistical screening only. Never compare against ATTOM `marketValue` or any third-party "market value" that could originate from the same county records.
- **Full pipeline analysis**: comparable sales, user photos, and our own measurements — independent evidence that does not depend on the county's numbers.
- **User photos + measurements**: proprietary data. Treat as higher-trust than county or ATTOM assessment data.
- **Calibration system**: learns from real outcomes so the case file becomes increasingly independent from county sources.

@.claude/rules/data-trust.md

## Payment & Messaging Rules — CRITICAL

- All payments happen before the full valuation is shown.
- Never use the word "free" in user-facing copy. Use "run the numbers" or "check your assessment".
- Tax bill uploaders get 15% off (`TAX_BILL_DISCOUNT` in `src/config/pricing.ts`).
- Tax bill uploaders skip redundant ATTOM assessment lookups. ATTOM is still called for building details and comps.
- The post-payment optimistic result is a teaser, not the real analysis.

@.claude/rules/payment-rules.md

## Legal Boundaries

- Unsigned AI work is an **AI-assisted valuation analysis**, not a certified, licensed, lender, or USPAP appraisal.
- A packet marked ready is not filed.
- Representation stays off instant checkout and requires jurisdiction eligibility plus a written engagement.
- Resourceful is pro se by default when representation authority is unknown.

## What NOT To Do

- Never auto-deliver a case or skip admin review
- Never hardcode county-specific logic in application code
- Never hardcode AI model names anywhere except `src/config/ai.ts`
- Never use the `NEXT_PUBLIC_` prefix on service role keys or secret keys
- Never use ATTOM `marketValue` as ground truth for valuations or comparisons
- Never trust county assessment data as accurate — always verify independently
- Never say "free" in any user-facing text
- Never market Anthropic, Gemini, or Claude as the product
- Never pass undefined API keys to SDK constructors — throw early with a clear message
- Never label a prepared packet as submitted without durable filing proof

@.claude/rules/architecture.md
