# RouteBridge frontend

[Project setup](../../README.md#getting-started) · [Backend](../lib/README.md) · [Scenario guide](../../docs/SCENARIOS.md)

The UI and server code share one Next.js project. Run commands from the repository root. There is no separate install under `src/app`.

## Page directory

Each path below corresponds to a `page.tsx` file. The access column describes the page, which can be narrower than the permissions of an underlying action. An authorized URL need not appear in every sidebar.

### Public and account screens

The tour, sign-in and registration are entry points for visitors. The three account status pages require a signed-in user.

| Path | Purpose |
| --- | --- |
| [`/`](page.tsx) | 3D shuttle, story navigation and account links |
| [`/login`](login/page.tsx) | Sign in and, when available, choose a local demo account |
| [`/signup`](signup/page.tsx) | Register a student with a verified college |
| [`/verification-pending`](verification-pending/page.tsx) | Student enrollment review and status check |
| [`/account-pending`](account-pending/page.tsx) | Pending access and inactive accounts |
| [`/unauthorized`](unauthorized/page.tsx) | Explain an unavailable workspace and offer a return path |

### Students and parents

| Path | Access | Main interaction |
| --- | --- | --- |
| [`/dashboard`](dashboard/page.tsx) | Student | Compare route seats and times, explore stops, check bookings and open the student pass |
| [`/routes`](routes/page.tsx) | Student | Search, filter and sort ordinary college routes. Preview a route or stop. |
| [`/routes/[routeId]`](routes/%5BrouteId%5D/page.tsx) | Student | Select a trip and pickup, inspect the map and request a seat |
| [`/missed-bus`](missed-bus/page.tsx) | Student | Report a missed trip, compare alternatives and follow the request |
| [`/bookings`](bookings/page.tsx) | Student | Search the [30 most recent requests](../lib/supabase/bookings.ts), review details and cancel eligible bookings |
| [`/profile`](profile/page.tsx) | Student | Inspect the pass and enrollment. Edit the full name and optional phone. |
| [`/parent`](parent/page.tsx) | Parent or guardian | Inspect the linked student's journeys, activity, incidents and alerts |

The parent menu uses `#family-journeys`, `#family-activity` and `#family-alerts` on the same page. The [family query](parent/family-data.ts) requests up to 20 recent bookings and ten missed-bus reports. The other roles do not have separate editable `/profile` pages.

### Drivers and operators

| Path | Access | Main interaction |
| --- | --- | --- |
| [`/driver`](driver/page.tsx) | Driver | Choose an assigned trip, review boarding and report an issue |
| [`/driver/active`](driver/active/page.tsx) | Driver | Preview a stop, save progress and delay, start or complete a trip |
| [`/driver/manifest`](driver/manifest/page.tsx) | Driver | Search passengers and record boarding, drop-off or no-show |
| [`/operator`](operator/page.tsx) | Operator | Compare departures, fleet and requests |
| [`/operator/routes`](operator/routes/page.tsx) | Operator | Create routes, add stops and schedule trips |
| [`/operator/vehicles`](operator/vehicles/page.tsx) | Operator | Add vehicles, link drivers and review fleet status |

### Administration

| Path | Access | Main interaction |
| --- | --- | --- |
| [`/admin/college`](admin/college/page.tsx) | College admin | Review service, verification and emergency requests |
| [`/admin/verification`](admin/verification/page.tsx) | College admin | Review student enrollment |
| [`/admin/partnerships`](admin/partnerships/page.tsx) | College admin | Request and review college partnerships |
| [`/admin/routes`](admin/routes/page.tsx) | College admin | Inspect college routes, trips and mapped stops |
| [`/admin/partner`](admin/partner/page.tsx) | Partner admin | Review shared capacity and agreement activity |
| [`/admin/partner/partnership`](admin/partner/partnership/page.tsx) | Partner admin | Review existing agreements and eligible decisions |
| [`/admin/partner/shared-transport`](admin/partner/shared-transport/page.tsx) | Partner admin | Inspect shared routes, trips, stop maps and seats |
| [`/admin/public-transport`](admin/public-transport/page.tsx) | Public transport admin | Edit services, availability and stop information |
| [`/admin/system`](admin/system/page.tsx) | Super admin | Explore the directory, change account access and reset local demo records |
| [`/admin/audit`](admin/audit/page.tsx) | Super admin | Search the [100 most recent audit events](admin/audit/records.ts) and inspect linked records |

### Shared pages

| Path | Access | Main interaction |
| --- | --- | --- |
| [`/notifications`](notifications/page.tsx) | All active roles | Search and filter the 50 most recent personal updates, change read status and follow applicable links |
| [`/public-transport`](public-transport/page.tsx) | All active roles | Search published services, compare fares, inspect stops and maps. Publishing controls are on the admin page. |
| [`/admin/requests`](admin/requests/page.tsx) | College admin, operator | Approve or reject ordinary booking requests |
| [`/admin/incidents`](admin/incidents/page.tsx) | Driver, operator, college admin, partner admin, super admin | Review incidents. Operators, college admins and super admins can update status. Partner submission requires local mode. |

## Shared interactions

- [AppShell](../components/layout/app-shell.tsx) defines each role's navigation. [Workspace search](../components/layout/workspace-search.tsx) matches menu labels with Ctrl+K or Command+K. It searches the current menu, not all application records.
- [Workspace links](../components/layout/workspace-links.tsx) keep section selection in sync with browser history. Check the collapsed desktop sidebar and the keyboard-operated mobile drawer.
- [Theme control](../components/layout/theme-control.tsx) offers Light, Dark and System. [Root layout](layout.tsx) reads saved theme and sidebar preferences before rendering.
- [Route maps](../components/maps/route-map.tsx) show scheduled geometry or a path through mapped stops. Missing street tiles and missing coordinates produce different fallback messages.
- [Tour data](../components/showcase/data/storyData.ts) defines `STOP_ORDER`. The [3D renderer](../components/showcase/three/createRealisticVan.ts) handles drawing and resizing. The [preview](../../public/station-preview.webp) supports the loading and fallback experience.

## Verification

Run the [development checks](../../README.md#development). For the workspace test alone, run `npm run test:browser -- --grep "workspaces fit"` after building. The test checks dashboards at 390, 768 and 1440 pixels, including keyboard navigation and theme switching. It visits sidebar links at phone width. Automated accessibility scans cover selected mobile and desktop dashboard states.
