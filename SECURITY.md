# Security model

This document describes the security boundaries of Impression. It is not a
security certification or penetration-test report.

## Protected assets

- Account identity and profile fields stored in Firebase Auth/Firestore.
- Practice progress synced under a user's Firestore path.
- Payment state, which must not be grantable by editing browser storage.

## Trust boundaries

- The browser is untrusted. `localStorage` can be edited by the user.
- GitHub Pages serves a static export. There is no first-party application
  server in this repository.
- Firebase client configuration (`NEXT_PUBLIC_FIREBASE_*`) is public by design.
  Access control belongs in Auth and `firestore.rules`.
- Payment secrets and signature verification belong on a backend that is not
  part of this static app.

## Current safeguards

- Production Pages builds set `NEXT_PUBLIC_APP_ENV=production` and fail if
  Firebase public config is missing.
- Demo credentials and mock payments run only outside production.
- Live checkout is refused in production unless `NEXT_PUBLIC_API_ENDPOINT` is
  set. Successful Razorpay callbacks are sent to `verifyPaymentSignature`
  before `upgradeToPremium`.
- Production subscription state is not restored from `localStorage` unless a
  configured backend confirms it.
- Profile and progress writes are allow-listed. Firestore rules permit
  owner-only read/write on `users/{uid}` and `users/{uid}/history`.
- A Content Security Policy is published as a meta tag because Pages cannot set
  response headers. Pinch-zoom is allowed.
- CI runs lint, typecheck, unit tests, and `next build`. Pages deploy depends
  on those checks and uses the official `actions/deploy-pages` action.

## Known limitations

- This repository does not include a payment backend. Without one, production
  checkout cannot complete a live charge.
- Client-side signature checks are not a substitute for server verification,
  webhooks, and entitlement storage.
- Firebase web API keys can be copied from the static bundle. Restrict them by
  HTTP referrer and keep Firestore rules deployed.
- The CSP meta tag cannot set `frame-ancestors`. Pages also cannot send HSTS or
  other response headers.
- Demo mode stores the mock session and progress in the browser.

## Reporting

Report security concerns privately to the project maintainer rather than
posting exploit details in a public issue.
