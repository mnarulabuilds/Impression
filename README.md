# Impression

Impression is a Next.js communication-coaching app for practicing interviews,
presentations, pitches, and everyday conversations. The repository root is the
Next.js project root; application code is maintained in TypeScript under
`app/`, `components/`, `config/`, `contexts/`, `hooks/`, `i18n/`, and `utils/`.

## Decisions

- The production site is a static export hosted on GitHub Pages under
  `/impression`. Next.js `basePath` is the source of truth for in-app routing;
  raw `window.location` redirects use `/impression`.
- `NEXT_PUBLIC_APP_ENV` selects development, staging, or production. Production
  Pages builds set it explicitly and fail if Firebase public config is missing.
- Demo sign-in and mock checkout exist for local and staging demos only.
- Premium entitlement is not granted from editable `localStorage` in
  production. A payment backend must verify the charge first.
- Firestore access is owner-only. The client may write only allow-listed
  profile and progress fields.

## Run locally

```bash
cp .env.example .env.local
npm install
npm run dev
```

The app is served at `http://localhost:3000/impression`.

In development and staging, sign in with the demo account:

- Email: `demo@impression.local`
- Password: `ImpressionDemo2026!`

No Google or Firebase login is needed for the demo account. Demo sessions and
progress are stored locally in the browser.

A production `next build` requires `NEXT_PUBLIC_APP_ENV=production` **and** the
`NEXT_PUBLIC_FIREBASE_*` values. To produce a static export without those
secrets, set `NEXT_PUBLIC_APP_ENV=staging`.

## Environment modes

Set `NEXT_PUBLIC_APP_ENV` to `development`, `staging`, or `production`.
Development is the default for `next dev`; production is the default for a
production build when the variable is omitted.

| Mode | Sign-in | Payments and other configured mocks |
| --- | --- | --- |
| `development` | Demo credentials | Enabled |
| `staging` | Demo credentials | Enabled |
| `production` | Firebase Google sign-in | Disabled |

## Payments and auth limitations

- Production Google sign-in needs a Firebase project, Google provider, and
  deployed `firestore.rules`. This repo does not provision Firebase.
- Production payments require a configured backend (`NEXT_PUBLIC_API_ENDPOINT`)
  that creates orders and verifies signatures. The browser never holds a
  payment secret.
- GitHub Pages cannot host that backend. If `NEXT_PUBLIC_API_ENDPOINT` is
  empty, production checkout is refused. Mock checkout remains available only
  in development and staging.
- Do not treat a Razorpay success callback or a `localStorage` flag as proof of
  payment. `verifyPaymentSignature` must succeed before the UI upgrades the
  plan, and a returning production session is re-checked with the backend when
  one is configured.
- Firebase client configuration is supplied with `NEXT_PUBLIC_FIREBASE_*`
  variables. Do not put private keys or server secrets in `NEXT_PUBLIC_*`
  variables.

## Deploy

Pushes to `master` run lint, typecheck, tests, and a staging build in CI.
The Pages workflow repeats those checks, then builds with
`NEXT_PUBLIC_APP_ENV=production` and the Firebase/payment repository secrets
before deploying with `actions/deploy-pages`.

Required GitHub Actions secrets for the production Pages build:

- `FIREBASE_API_KEY`
- `FIREBASE_AUTH_DOMAIN`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_STORAGE_BUCKET`
- `FIREBASE_MESSAGING_SENDER_ID`
- `FIREBASE_APP_ID`

Optional payment secrets: `RAZORPAY_KEY_ID`, `PAYMENT_API_ENDPOINT`. Without a
payment API endpoint, the published production app will not offer live
checkout.

Deploy `firestore.rules` to the Firebase project before enabling production
sign-in.

## Commands

```bash
npm run dev
npm run build
npm start
npm run lint
npm run typecheck
npm test
npm run test:coverage
```

Unit coverage is enforced at 70% for core analysis, progress, language, question,
scenario, and environment logic. UI presentation and external-service adapters
are outside that unit-coverage denominator.

See `SECURITY.md` for the security model and remaining limitations.
