# Resourceful iOS companion

First native slice for the case operating system. The app talks to `/api/app/v1` with a Supabase access token. Checkout, long-form review, and admin stay on the web.

## Open and build

```bash
cd ios/Resourceful
xcodegen generate
open Resourceful.xcodeproj
```

Xcode 27.2 is the expected toolchain. From the repo root:

```bash
xcodebuild -project ios/Resourceful/Resourceful.xcodeproj -scheme Resourceful -destination 'platform=iOS Simulator,name=iPhone 27.2' build
```

## Configure

The simulator talks to `http://127.0.0.1:3000` by default. In the app Settings sheet, set:

- Case API base URL
- Supabase URL
- Supabase anon key

Use the same public values as the web app. Do not put a service-role key in the iOS app.

Sign-in uses Supabase Auth password grant, stores the session in the Keychain, and sends `Authorization: Bearer <access token>` on every `/api/app/v1` request.

## First slice

- Sign in
- Case home with deadline and next action
- Camera or photo-library capture for tax bills and property photos
- Case status and workfile summary
- Record filing proof and outcome

Push notifications, App Store assets, and on-device intake or checkout are out of this slice.

## Legal boundaries

- Unsigned AI work is shown as an AI-assisted valuation analysis.
- A packet marked ready is not filed.
- Filing proof requires a confirmation number or a receipt photo.
- Unknown county deadlines stay unverified. The app does not invent a due date.
