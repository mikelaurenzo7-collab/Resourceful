# iOS architecture and customer app API

Resourceful’s web app remains the system of record for marketing, checkout, long-form review, and admin. The native iOS companion is the daily operator: sign-in, case home, photo capture, filing proof, and outcome. Both clients talk to the same customer API.

This document is the contract for `/api/app/v1`. It does not describe App Store packaging, push notifications, or on-device checkout.

## Auth

Customer APIs previously accepted only the web cookie session. Partner `/api/v1` uses firm API keys (`rfl_…`), which is the wrong credential for a consumer app.

`/api/app/v1` accepts either:

1. The existing web cookie session
2. `Authorization: Bearer <supabase access token>`

The server validates the token with the Supabase anon key and `auth.getUser()`. It never sends the service-role key to web or iOS. Partner API keys are rejected on this surface.

If a bearer token is present, it is used even when a cookie session also exists. An invalid bearer token fails closed with `401`.

iOS should sign in with Supabase Auth, store the session in the Keychain, and send the access token on every request. Refresh the token with the Supabase client before retrying a `401`.

## Ownership and RLS

Every case route authenticates first, then checks ownership with the same rule as the dashboard:

- If `reports.user_id` is set, it must match the signed-in user
- If `reports.user_id` is null, `reports.client_email` must match the signed-in email

Case list reads go through the user-scoped Supabase client so row-level security still applies. Joined workfile data that clients cannot read directly is loaded only after the ownership check. Storage writes for photos use the server after that check; the app never receives elevated credentials.

Unknown cases return `404`. Cases that exist but belong to someone else return `403`.

## Routes

Base path: `/api/app/v1`

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/session` | Current user and whether auth came from cookie or bearer |
| `GET` | `/cases` | Owner’s cases, each with one next action |
| `GET` | `/cases/:id` | Case detail, deadline confidence, filing proof, workfile summary |
| `GET` | `/cases/:id/next-action` | The single next action and deadline for that case |
| `POST` | `/cases/:id/photos` | Multipart photo upload (`file`, `photo_type`, optional `sort_order`, `caption`) |
| `POST` | `/cases/:id/filing-proof` | Record filing date, method, and durable proof |
| `POST` | `/cases/:id/outcome` | Record pending or final appeal outcome |

Case IDs are the existing report IDs. There is no separate cases table in this slice.

### Session

```json
{
  "user": { "id": "uuid", "email": "owner@example.com" },
  "auth": { "method": "bearer" }
}
```

### Case list and detail

Each case includes address, service type, report status, filing status, and `next_action`. Detail also includes:

- `deadline.date`, `deadline.rule`, `deadline.confidence` (`county_rule` or `unverified`)
- `filing_proof.confirmation_number` and `filing_proof.receipt_storage_path`
- `filed_with_proof`
- `workfile.delivered`, `workfile.pdf_available`, `workfile.case_strength_score`
- photo count and tax-bill flag

If the county deadline is unknown, the API returns `deadline.confidence: "unverified"` and a null date. Clients must not invent a due date.

Sensitive fields such as payment identifiers, follow-up tokens, admin notes, and pipeline stacks are omitted.

### Next action

The API maps the current report, filing proof, and county rules through `src/lib/cases/` so web and iOS show the same next action. The response keeps `next_action.code` as the shared action kind:

| Code | When |
| --- | --- |
| `complete_intake` | Checkout is unfinished |
| `add_photos` | Photo review is waiting on owner photographs |
| `add_evidence` | The workfile cannot support a value without more evidence |
| `wait_for_analysis` | The pipeline is running |
| `wait_for_review` | Quality review or delivery is in progress |
| `wait_for_support` | A technical pipeline failure needs staff review |
| `review_analysis` | A non-appeal analysis is ready |
| `verify_deadline` | The county filing deadline is unknown or unverified |
| `verify_authority` | Representation authority is unverified |
| `file_appeal` | A delivered tax-appeal workfile is ready to file |
| `record_filing_proof` | Date and method were saved without confirmation, a receipt, or tracking |
| `prepare_for_hearing` | Filing proof is on record and a hearing is typically required |
| `record_decision` | Filing proof is on record and the owner should save the decision |
| `none` | A final outcome is recorded |

### Photo upload

`POST /cases/:id/photos` reuses the existing report photo rules: JPEG, PNG, WebP, or HEIC; 50MB max; 30 photos per case; magic-byte check. iOS should send the camera image as multipart `file`.

### Filing proof

A packet marked ready is not filed. Date and method alone are not filing proof.

`POST /cases/:id/filing-proof` requires:

- `filed_at` — ISO date, not in the future
- `filing_method` — `online`, `email`, `mail`, or `in_person`
- **and** either `confirmation_number` or a receipt image (`receipt` or `file` in multipart)

JSON is accepted when the owner has a confirmation number. Multipart is accepted when the owner photographs a receipt, accepted email, or certified-mail record.

The server stores the filing lifecycle on the report and the confirmation or receipt reference on the related `form_submissions` row. The case is `filed_with_proof` only after that durable proof is present.

### Outcome

`POST /cases/:id/outcome` reuses the existing outcome validation and lifecycle:

```json
{
  "outcome": "won",
  "new_assessed_value": 285000,
  "notes": "Board adopted the requested value."
}
```

Allowed outcomes: `won`, `lost`, `pending`, `withdrew`, `didnt_file`. A winning outcome requires a lower assessed value. Outcomes other than `didnt_file` require durable filing proof first.

## Errors

| Status | Meaning |
| --- | --- |
| `400` | Validation failed, including missing confirmation or receipt |
| `401` | Missing or invalid cookie/bearer auth |
| `403` | Authenticated user does not own the case |
| `404` | Case not found |
| `409` | Lifecycle conflict, including filing proof already recorded |
| `413` | Photo larger than 50MB |

## iOS first slice

The native app should cover:

- Sign in
- Case home with deadline and next action
- Camera capture for tax bill and property photos
- Case status and workfile summary
- Record filing proof and outcome

Push notifications, App Store assets, and full intake or checkout on iOS are the next native milestone. Checkout can stay on the web until Apple payment rules and this API are stable.

## Out of scope for this API

- Partner report creation (`/api/v1`)
- Admin review and pipeline controls
- Online filing adapters or representation checkout
- Direct Storage or service-role access from the device
