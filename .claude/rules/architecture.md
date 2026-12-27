# Architecture Rules

## Jurisdiction Rule

Launch is county-first. Schema support for many counties is not permission to claim nationwide checkout.

- **No county-specific logic is hardcoded in application code.**
- County-specific behavior comes from the versioned `county_rules` database table:
  - Assessment ratios
  - Appeal board names
  - Filing deadlines
  - Form names
  - Hearing formats
  - Representative authority
- Unknown rules fail closed and create a verification task
- The data-router supports county-specific API adapters via `county_rules.assessor_api_url`
- ATTOM is a licensed data source, not a substitute for verified jurisdiction rules

## Code Organization

| What | Where |
|------|-------|
| AI model identifiers | `src/config/ai.ts` via `AI_MODELS.*` |
| Database queries | Typed repository functions in `src/lib/repository/` |
| External API calls | Typed service modules in `src/lib/services/` |
| Prices | `PRICING` constants from `src/config/pricing.ts` |
| Env vars | `.env.example` (documented), never hardcoded |

## Pipeline Rules

- Stages 1-7 collect evidence and assemble the workfile
- Completed work routes to admin review (`pending_approval`)
- Stage 8 is customer release after approval, not unattended auto-delivery
- If notification email fails, the case remains available on the dashboard
- `pipeline_last_completed_stage` tracks resume point on failure
- `pipeline_error_log` (JSONB) captures stage errors
- A packet marked ready is not filed

## Security Rules

- RLS is enabled on every Supabase table — never bypass without explicit justification
- **NEVER** use `NEXT_PUBLIC_` prefix on service role keys or secret keys
- Use the admin client (`createAdminClient`) only in server-side code, never in browser context
- Validate all inputs before passing to AI models or external APIs
