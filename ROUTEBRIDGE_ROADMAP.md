# RouteBridge repair and improvement plan

Audit baseline on 31 December 2026 at `feature/routebridge-ui-redesign`, commit `d32ffe8`, three commits ahead of `main` at review time. This checklist records the original findings. The fixes are on `fix/routebridge-demo-stability`. The interface redesign continues from `8e58390` on `feature/routebridge-experience`. See the verification log for completed checks and partial fixes.

## Interface redesign

The shared [workspace styles](src/app/experience.css) apply to all signed-in pages. Press Ctrl+K or Command+K to find a page for the current role. Dashboard cards select a dataset. The count control switches to percentages and selecting a status highlights its share of the ring. These figures describe the records loaded for the signed-in account.

| Pages | What changed |
| --- | --- |
| Home and 17-stop tour | The pickup bay has two shelters, planting, timetable signs and crossings. The shuttle turns slowly through 360° with pause, manual rotation and zoom. Reduced motion disables the automatic turn. The renderer batches repeated parts, caches the stationary platform and stops drawing when paused and settled. A local preview covers loading and WebGL fallback. |
| Login, signup and account states | The form comes first on phones. Account access, enrollment and verification screens share the new layout and typography. |
| Student dashboard, routes and route details | Switch routes on the map, look up intermediate stops, sort by departure, duration or fare and filter by available seats. The map represents a schedule. |
| Missed bus, bookings, profile and notifications | The missed-bus flow uses the new form and card styles. Search booking history and notices, filter by status, or use the student identity card to check enrollment details. |
| Driver, active trip and manifest | Compare assigned trips and passenger status, follow the current trip and search a manifest by name, booking, pickup or drop-off. |
| Parent | Inspect recent bookings, missed buses and incidents for the linked student. |
| College and partner admins | Switch between enrollment, incidents, agreements, trips and routes as appropriate. Search verification, approvals, incidents, routes and partnership lists. |
| Operator, vehicles and routes | Check fleet, driver and trip status and search vehicle registrations, drivers and routes. |
| Public transport and administration | Compare services by mode or availability and search services by provider or stop. |
| System administration and audit | Inspect account roles, colleges and agreements and search audit events by actor or action. |

Search controls on record lists appear with at least two entries. A group filter appears when entries have different group values. The redesigned pages use the existing role permissions and booking rules.

### Page-by-page browser review

Reviewed the home tour and 32 other pages using disposable local accounts. The workspace checks covered 320, 360, 375, 768, 1024 and 1360 CSS pixels. Automated checks covered document overflow and axe WCAG A and AA rules in light and dark mode. Physical devices and hosted Supabase remain unverified.

- Student signup previews the pass while typing. Pending access screens wrap long account identifiers.
- The desktop sidebar remembers its collapsed state. The mobile drawer restores focus on close. The tour and workspaces share the theme setting.
- Notification controls move above the message in narrow panels. The parent inbox occupies a separate row.
- Operator schedules read related trips from the local adapter. Fleet, account and public service forms keep field labels visible.
- For the 3D tour, check rotation, manual controls, pause, zoom, the first scroll transition and the reduced-motion fallback separately.

## How to resume

The 15 core items are complete on the fix branch. See the verification log below for scope and test evidence. Use isolated fixtures for further changes. Keep production deployment separate. Review AGENTS.md and the relevant installed Next.js guide before editing.

**Original test coverage.** Local JSON mode on Node 24.14.1 and Next.js 16.5.1. Eight demo roles signed in and 27 authenticated pages returned HTTP 200. Browser checks covered student login, dashboard and missed-bus options. A page response alone does not establish that submissions work. The full booking lifecycle, simultaneous requests, mobile layouts, all themes and live Supabase were unverified.

## P0 · Restore a buildable demo

- [x] **01 · Fix the build and duplicate notification heading.** Confirmed by TypeScript, production build and browser. [Dashboard](src/app/dashboard/page.tsx#L765) passes `showHeader` to [NotificationList](src/components/notifications/notification-list.tsx#L20), which only accepts notifications. Support an optional boolean defaulting to true and conditionally render the internal heading and description. Verify one heading on the dashboard and a complete heading on the notifications page. Run type checking and a production build.
- [x] **02 · Clear three lint errors.** Fix apostrophes at [dashboard lines 342 and 417](src/app/dashboard/page.tsx#L342). Remove the synchronous state reset from the [mobile menu effect](src/components/layout/mobile-workspace-menu.tsx#L39). Close on navigation through event handlers or reset menu state with a pathname key. Verify link navigation, browser back, Escape, focus return and scroll restoration. Run lint. Review ESLint 10 peer warnings separately before changing packages.
- [x] **03 · Stop offering expired departures.** All five [demo trips](data/routebridge.local.json) were dated 12 December, including one still in progress. The dashboard showed 7:10 AM as next departure on 31 December. [Route queries](src/lib/supabase/routes.ts#L185) skip local date filtering. [Local candidate and booking logic](src/lib/local/client.ts#L475) relies on status. Use a shared service clock in the configured transport timezone, refresh demo schedules without rewriting history, and recheck eligibility when booking. Only allow in-progress trips if pickup is still reachable. Select the earliest eligible departure across routes. Test yesterday, midnight, passed pickup, future trip, no service and a demo reopened the next day.
- [x] **04 · Assign a genuine emergency alternative.** Browser showed the missed Eastfield Partner Connector as the emergency option. [Recommendation creation](src/lib/supabase/recommendations.ts#L159) stores the original trip and [local approval](src/lib/local/client.ts#L1119) can book it. Keep the original trip for context. Require a separate eligible trip and valid pickup before confirmation. Recheck capacity, approval scope and trip status in both data modes. Test no vehicle, full vehicle, duplicate approval and successful assignment. Confirm one booking appears on the correct driver's manifest.
- [x] **05 · Let students report a later missed bus.** The seeded student already sees a matching request. [Request lookup](src/lib/supabase/missedBus.ts#L107) also includes resolved requests and [the page](src/app/missed-bus/page.tsx#L31) hides the form whenever a request exists. Separate active requests from history. Define closure after standard and emergency approval, cancellation, rejection and expiry. Check that duplicate active reports are prevented, a resolved report remains in history and a later report can be submitted.

## P1 · Make the transport workflow reliable

- [x] **06 · Improve ranking and explain matches.** [Scoring](src/lib/supabase/recommendations.ts#L125) uses fixed values and assigns rank in insertion order. Three options displayed 100%, and public transport at 56% preceded emergency at 59%. Apply the [documented priority](README.md) of same college, partner, emergency, public information, then help. Within each group rank by reachable pickup, destination, time, walking distance and seats. Use a stable tie-breaker. Avoid precise percentages when data is missing. Test a missed departure, incompatible destination, inactive partnership, full bus and equal scores. Public options must remain information-only.
- [x] **07 · Protect seat counts and waitlists.** Code-review risk, no race reproduced. [Local storage](src/lib/local/store.ts) queues file writes after separate reads. Serialize the complete read, check and write operation for single-process demos. Use database transactions for shared deployments. Test two simultaneous requests for one seat, duplicate clicks, rejection, cancellation, waitlist promotion and no-show. Check for lost records, duplicate codes and incorrect remaining seats. Preserve human approval when promoting a request.
- [x] **08 · Surface failed operations.** [Server actions](src/app/actions/operations.ts) discard several returned errors. Check partnership decisions, incident reports, progress updates and notification reads. Return actionable feedback, preserve input on failure and prevent duplicate retries. Simulate an unsuccessful save for each flow and verify the UI never reports success for it.
- [x] **09 · Verify the complete journey.** Use isolated demo data. Register a student, verify through college admin, report a missed bus, request a seat, approve as admin or operator, check the assigned driver manifest, start trip, board and drop off. Confirm the linked parent's updates, notification read state, booking history and audit records. Repeat with partner transport, rejection, cancellation, emergency approval and no-show. Confirm a blocked account and an unverified student see the expected access screens.
- [x] **10 · Add repeatable tests.** No project test suite was found. Start with unit tests for date eligibility, ranking and status transitions, then integration tests for seat accounting and browser tests for the main journey. Run type checking, lint, tests and build in CI. Keep fixtures independent of the tracked demo JSON.

## P2 · Improve the demo and prepare deployment

- [x] **11 · Simplify the student dashboard.** Reduce repeated verification information, make the missed-bus action easy to find and limit recent notifications and bookings with working View all links. Show an explicit empty state when no trip qualifies. Verify pending, active, delayed, completed and empty states.
- [x] **12 · Check all eight workspaces.** Review student, parent, college admin, partner admin, driver, operator, public transport admin and super admin on phone, tablet and desktop. Use the shared shell and consistent navigation, headings, forms, loading, success, error and empty states. Verify light, dark and system themes, keyboard access, reduced motion, readable contrast, maps and tables without page overflow.
- [x] **13 · Make the demo repeatable.** Test the existing reset only on a disposable copy. Prepare a fresh student with no open report, a reachable partner trip, an emergency alternative and a linked parent. Confirm two consecutive walkthroughs work. Document what reset deletes. Keep a working offline path if map tiles are unavailable.
- [x] **14 · Separate demo and production.** [Data mode](src/lib/dataMode.ts) defaults to local JSON. Keep demo accounts, shared credentials and reset controls confined to an explicit demo environment. Require production configuration and a private session secret. Verify [Supabase migrations](supabase/migrations) and role permissions using staging data. Run the same booking and approval tests in both modes. Smoke-test standalone output with static assets before deploying. Keep credentials out of source control.
- [x] **15 · Improve maintainability after tests exist.** Split [local client](src/lib/local/client.ts) by responsibility, extract dashboard sections, narrow broad types in [storage](src/lib/local/store.ts) and scope feature-specific CSS. Keep existing public interfaces stable. Run the workflow tests after each extraction.

## Optional enhancements after the core demo works

These are ideas pending product decisions. They are outside the confirmed bug list.

- Explore live trip updates and dynamic ETAs. Clearly distinguish manual driver progress from measured GPS and show when data was last updated.
- Evaluate QR boarding with a manual fallback, real-time parent alerts and a more interactive route map.
- Improve analytics with time to approval, fulfilled fallback requests and seat utilization. Compare displayed values with known fixture totals.

## Verification log

| Date | Version and mode | Checks | Result |
| --- | --- | --- | --- |
| 2026-12-31 | d32ffe8, local JSON | npm ci, dev server, role sign-ins, page responses, student browser walkthrough | Installed with peer warnings. 8 sign-ins and 27 page responses succeeded. Findings above remain open. |
| 2026-12-31 | d32ffe8, local JSON | npm run lint, npx tsc --noEmit, npm run build | Three lint errors. TS2322 blocked type checking and production build. |
| 2026-12-31 | Local fix branch, items 01–02 | Lint, type check, production build, authenticated HTML and 390px browser | Passed. Dashboard preview and standalone notifications each show one heading. Escape, focus return, scroll restoration, link navigation and browser Back passed. |
| 2026-12-31 | Local JSON, items 03–06 | Three clock tests, isolated in-memory local client checks with simulated time 07:15 PKT | Passed midnight rollover, date and time guards, expired request, regular and emergency approvals, duplicate approval rejection and one manifest entry per scenario. Blocked no seats, inactive vehicle, original trip and departed trip. |
| 2026-12-31 | Local dev server | Authenticated dashboard, notifications, routes and missed-bus form | HTTP 200 for all four. Confirmed fresh form after expired request and empty next departure after service hours. |
| 2026-12-31 | Isolated PostgreSQL via PGlite | All migrations, seed and [transport regression test](tests/transport.sql) with an auth schema stub | Passed route visibility, regular and emergency resolution, alternate pickup, one seat deducted, duplicate approval rejection, expired departure rejection and direct booking. |
| 2026-12-31 | Local JSON in memory, 07–09 | Concurrent requests for one seat, duplicate request, cancellation and manual waitlist approval | One requested, one waitlisted, duplicate blocked, promotion succeeded after cancellation. Concurrent duplicate missed reports produced one active request. |
| 2026-12-31 | Local client with isolated data, 09 | Same-college and emergency journeys | Both reached driver boarding, drop-off and trip completion. Linked parent received boarding and completion alerts and could mark a notification read. |
| 2026-12-31 | Server action checks, 08 | Invalid input and simulated RPC failures for seven operations | Each returned a user-facing message without revalidation. Lint, type check and build passed. The incident form retry was later verified in Chrome. |
| 2026-12-31 | Local branch after dashboard and storage refactoring | npm test, lint, tsc, production build, Playwright with Chrome, git diff --check | All passed. 9 automated Node tests and 3 browser scenarios. Normal and emergency approvals appear in audit history. Completed journeys clear the confirmation. |
| 2026-12-31 | Standalone demo with reduced motion | 8 roles at 390, 768 and 1440 px in light, dark and system themes | No page overflow across 72 combinations. Theme menu Enter, Escape and focus restoration passed. Blocked street tiles preserved route markers. |
| 2026-12-31 | PGlite | tests/postgres-auth.sql, migrations, seed and tests/transport.sql | Passed, including student partner pickup visibility, open report closure and pending emergency protection. |

### Continuation on fix/routebridge-demo-stability

- **03–06** · Service dates roll over in Karachi. Today's future scheduled and boarding departures qualify. In-progress pickups are excluded. Approval resolves a report. Cancellation and rejection keep the other options available until the student closes the report or it expires. A pending booking or emergency review blocks closing it. The SQL suite checks pending emergency protection and closure. The browser suite checks a new report after rejection.
- **06** · [Ranking](src/lib/transportRanking.ts) uses destination, estimated pickup reachability, service group, distance, time, seats and ID. Straight-line distance and 70 meters per minute plus two minutes are estimates. Unknown distances have a warning. Tests cover incompatible destinations, full buses, inactive partnerships, restricted routes and stable ties.
- **08–09** · [Browser suite](tests/browser/transport.spec.ts) passed registration and verification, inactive access, two resets, regular, emergency and partner journeys, an incident validation failure with retained text and successful retry, driver progress, no-show, parent alerts and read state.
- **10** · Added [CI](.github/workflows/checks.yml) for Node 24 checks, standalone Chromium journeys and an isolated PostgreSQL migration and booking job. Local PGlite passed the same SQL files including partner route and pickup visibility. GitHub-hosted execution remains unverified.
- **11–13** · Dashboard prioritizes missed-bus reporting, pending requests and next departures. Browser checked approval and a five-minute driver delay. A reset includes a linked parent, emergency vehicle and Eastfield Campus Link. Blocked map tiles still leave markers and the stop summary visible. [Setup and reset guide](README.md#demo-data).
- **14–15** · Explicit runtime backend, private demo secret requirement, reset limited to local mode, shared booking cards, typed storage metadata and separate partner eligibility. Run CI after further extractions.

### Local verification on 31 December 2026

- **07** · [PostgreSQL 17 test](tests/postgres.mjs) passed with the full migration set, seed and SQL regressions on a disposable Windows instance. Two connections competed for one seat. One approval succeeded and the other booking was waitlisted. Duplicate booking was blocked. Cancellation released the seat and a separate manual approval promoted the waiting student. Local JSON holds seats at request time and requires a single writer process. PostgreSQL reserves at approval.
- **08** · Browser tests submitted stale identifiers for partnership decisions, emergency approvals, driver progress and notification reads. All four returned a visible failure and succeeded on retry. Driver delay, emergency notes and the selected partnership action were retained. Corrected local decision values to match the SQL enum.
- **10** · 10 Node tests, 3 Playwright scenarios, TypeScript, ESLint, production build and whitespace checks passed. The CI database job now runs the same two-connection test.
- **12** · Corrected sidebar and dashboard contrast, timestamps and driver and operator labels. Checked 72 workspace, viewport and theme combinations with reduced motion. All 32 automated axe scans of mobile and desktop workspaces in light and dark passed the selected WCAG rules. Tested keyboard navigation in the mobile dialog, theme menu and partnership select. No table components were present in the checked workspaces. These tests do not establish full WCAG conformance.
- **14** · Smoke-tested standalone login in default local, custom-password local and Supabase configuration with placeholder settings. Only the default local demo exposed quick login. The test used no remote account. A custom password applies on reset.
- **15** · Extracted partnership handling, decision mapping and notification helpers, typed the storage fields used in notification enrichment, and scoped dashboard styles. Re-ran the browser workflows after refactoring. The dynamic local query layer still supports heterogeneous rows.

### Hosted verification

- **04, 14** · [GitHub Actions run 52971431635](https://github.com/muhammad-waqas99/routebridge/actions/runs/52971431635) passed all three jobs at commit `734ce40`. The [Supabase test](tests/supabase.mjs) used an isolated stack on the runner with real Auth and PostgREST. It created temporary users, signed in as student, college admin, driver and parent, and verified standard and emergency approvals, duplicate rejection, separate emergency pickup, resolved requests, one matching manifest entry and a linked parent notification. The stack was stopped successfully. Browser journeys use local JSON. No production or existing hosted Supabase project was modified.
- **10** · [GitHub Actions run 52971146345](https://github.com/muhammad-waqas99/routebridge/actions/runs/52971146345) passed at commit `74a6ebd`. Ubuntu ran the PostgreSQL 17 concurrency checks and the Node, lint, build, TypeScript and Chromium suites.

Run from the project root in PowerShell. Use a separate terminal for the dev server.

```powershell
npm.cmd test
npm.cmd run lint
npx.cmd tsc --noEmit
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:browser
```

```powershell
npx.cmd next dev -H 127.0.0.1 -p 3000
```

For a local morning walkthrough after service hours, set `$env:ROUTEBRIDGE_DEMO_TIME="07:15"` in that terminal before starting the server. The workspace displays the simulated time. Clear it with `Remove-Item Env:ROUTEBRIDGE_DEMO_TIME` and restart for real time. Supabase ignores this setting.
