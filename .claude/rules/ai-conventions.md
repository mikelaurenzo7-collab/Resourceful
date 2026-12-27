# AI Conventions

## OpenAI-First Architecture

Resourceful uses OpenAI as the runtime provider. Model roles are:

| Role | Default model | Use Case |
|------|---------------|----------|
| `AI_MODELS.PRIMARY` | GPT-5.6 Sol | Valuation, narratives, filing guides, high-judgment analysis |
| `AI_MODELS.RESEARCH` | GPT-5.6 Terra | Research and evidence organization |
| `AI_MODELS.FAST` | GPT-5.6 Luna | Quick classification and structured extraction |
| `AI_MODELS.VISION` | GPT-5.6 Sol | Photo condition and deferred-maintenance analysis |
| `AI_MODELS.DOCUMENT` | GPT-5.6 Sol | Tax bill and document extraction |

## Rules

- **NEVER** hardcode model names anywhere — always import from `src/config/ai.ts` as `AI_MODELS.PRIMARY`, `.RESEARCH`, `.FAST`, `.VISION`, `.DOCUMENT`
- **NEVER** pass `undefined` to an SDK constructor — validate env vars early and throw with a clear message
- Token limits live in `AI_TOKEN_LIMITS` in `src/config/ai.ts` — never hardcode token counts inline
- Do not configure Anthropic, Gemini, or Groq runtime paths
- The model may not manufacture comps, adjustments, defects, deadlines, market statistics, inspection findings, or representative authority

## Adding a New AI Call

1. Decide which role applies (PRIMARY / RESEARCH / FAST / VISION / DOCUMENT)
2. Use the matching `AI_MODELS.*` constant
3. Add a token limit to `AI_TOKEN_LIMITS` if this is a new call type
4. All AI service calls go in `src/lib/services/` — not inline in route handlers
