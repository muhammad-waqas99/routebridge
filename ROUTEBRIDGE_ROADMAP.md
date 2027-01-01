# RouteBridge roadmap and verification

[Overview](README.md) · [Walkthroughs](docs/SCENARIOS.md) · [Architecture](docs/architecture.md) · [Database coverage](supabase/README.md)

This is the current status of the original 15 repair items and the subsequent workspace redesign. The [original issue descriptions and dated verification log](https://github.com/muhammad-waqas99/routebridge/blob/ee384f8c769382d269c32e73c63e26cd5aa3c426/ROUTEBRIDGE_ROADMAP.md) are preserved in Git history. They describe earlier revisions, including failures that have since been fixed.

## Implemented work

| Items | Current behavior | Where to verify |
| --- | --- | --- |
| 01–02 · Build and lint | The application builds, passes TypeScript and lint checks, and has role-specific notification views. | [Checks](.github/workflows/checks.yml), [notifications](src/app/notifications/page.tsx) |
| 03 · Departure times | Booking uses the current Karachi service day and future scheduled or boarding trips. | [Clock tests](tests/serviceClock.test.mjs) |
| 04–05 · Recovery | Emergency service uses a separate vehicle and fixed pickup. Reports can resolve, close or expire. | [Fallback SQL](supabase/migrations/20261231000100_transport_fallback.sql), [walkthroughs](docs/SCENARIOS.md) |
| 06 · Ranking | Rank existing services by group, pickup distance, departure, seats and ID. | [Worked example](docs/OPTIMIZATION_AND_VALIDATION.md#3-worked-example), [tests](tests/ranking.test.mjs) |
| 07 · Last seat | Local operations are serialized. PostgreSQL checks capacity under locks. Waitlist promotion requires review. | [Local concurrency](tests/seats.test.mjs), [PostgreSQL concurrency](tests/postgres.mjs) |
| 08–10 · Errors and journeys | Browser flows cover invalid saves, approval, rejection, cancellation, boarding, no-show and linked updates. | [Browser suite](tests/browser/transport.spec.ts) |
| 11–12 · Interface | The eight workspaces use role navigation, responsive layouts, selectable themes and interactive views. | [All 33 page patterns](src/app/README.md) |
| 13 · Repeatable demo | Local reset builds a known dataset. Browser tests use disposable copies and separate server processes. | [Seed](src/lib/security/localSeed.ts), [test fixture](tests/browser/demo.ts) |
| 14 · Data modes | Production requires an explicit mode. Local mode requires a signing secret in production. | [Data-mode test](tests/dataMode.test.mjs), [Supabase limits](supabase/README.md#coverage-and-gaps) |
| 15 · Maintainability | Clock, ranking, partnership decisions and notifications have dedicated modules. The local client still handles multiple record types. | [Server guide](src/lib/README.md), [partnership tests](tests/partnership.test.mjs) |

## Redesign and follow-up fixes

| Revision | Result |
| --- | --- |
| [a97d8b1](https://github.com/muhammad-waqas99/routebridge/commit/a97d8b1) | Public tour, authentication, eight role workspaces, map and form interactions, responsive screens and expanded browser coverage |
| [470d115](https://github.com/muhammad-waqas99/routebridge/commit/470d115) | Each browser test receives a fresh process and restored demo data. Sign-in counters from one scenario no longer block later ones. |
| [ee384f8](https://github.com/muhammad-waqas99/routebridge/commit/ee384f8) | Driver stop previews selected during map loading are applied when the map is ready. |

## Verification record

[GitHub Actions run 53152800580](https://github.com/muhammad-waqas99/routebridge/actions/runs/53152800580) passed all three jobs at `ee384f8`. This is a historical result for that application commit. Check the [workflow history](https://github.com/muhammad-waqas99/routebridge/actions/workflows/checks.yml) for subsequent changes.

| Job | Evidence | Boundary |
| --- | --- | --- |
| `verify` | 10 Node tests, ESLint, production build, TypeScript and 17 Playwright tests | Browser tests use local JSON, Chromium and reduced motion. Selected dashboard states get automated axe checks. |
| `database` | PostgreSQL 17, migrations, SQL regressions and competing seat requests | Disposable cluster with a minimal Auth stub |
| `supabase` | Auth, PostgREST, approvals, linked notifications and manifest checks | Disposable stack with test identities and a controlled clock |

The documentation review used an isolated local copy of the committed demo data. Each of the eight demo roles visited all 27 protected [workspace pages](src/app/README.md#page-directory). The 46 allowed visits and 170 redirects to `/unauthorized` matched the access table. This was a separate check from the 17 browser tests in CI.

The review also checked registration, the duplicate student number response (HTTP 409), logout and reset counts. The [07:15 search](docs/SCENARIOS.md#1-miss-a-shuttle) returned six options with an active agreement and five after [suspension](docs/SCENARIOS.md#6-use-a-partner-route). The [dashboard image](docs/images/student-dashboard.webp) comes from a clean local reset.

## Remaining work

1. **Supabase role coverage.** Confirm the account activation policy gap and test scoped administrative changes. Exercise all eight workspaces against a dedicated staging stack before claiming parity.
2. **Capacity consistency.** Decide whether a pending request should hold a seat in both modes. Reconcile completed and no-show accounting if the product requires identical counters.
3. **Physical devices and accessibility.** Check touch targets, keyboard and screen-reader usage, map gestures, reduced motion and 3D performance on actual phones. Browser viewport checks cover only part of this work.
4. **Operational readiness.** Validate hosting, secret configuration, account provisioning, persistence and recovery in the target environment. The writable JSON demo is designed for a single process.

## Ideas outside the current release

Live GPS, dynamic arrival estimates, QR boarding and measured impact reporting would require additional implementation and validation. The current product uses scheduled maps, manual driver updates, in-app notifications and approval-based booking.

For repeatable commands, use [development checks](README.md#development) and [database verification](supabase/README.md#verification).
