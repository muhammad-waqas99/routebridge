# RouteBridge architecture

[Overview](../README.md) · [Integration contracts](INTEGRATION.md) · [Database guide](../supabase/README.md)

## 1. System architecture

RouteBridge has one Next.js App Router application. The browser renders the interactive parts of a page. The server reads the identity and account state, loads data and applies mutations through a client selected by the environment.

```mermaid
flowchart LR
    Browser[Browser] --> Page[Page and Server Components]
    Browser --> Form[Server Actions]
    Browser -->|Login and signup| API[Auth Route Handlers]
    Page --> Guard[Role and access checks]
    Form --> Guard
    Guard --> Read[Queries and domain helpers]
    Read --> Client[createClient]
    Form --> Client
    API --> Client
    Client -->|local| Local[Local client]
    Local --> Store[JSON store]
    Client -->|supabase| Cloud[Supabase SSR client]
    Cloud --> Auth[Auth]
    Cloud --> Data[PostgREST and SQL functions]
    Data --> PG[(PostgreSQL)]
```

This is a logical flow. For example, a public page can render without a role check. An authenticated read may call the server client several times while resolving the user, profile and role-specific record.

## 2. Frontend architecture

| Layer | Responsibility | Entry point |
| --- | --- | --- |
| Public tour | Story sections, shuttle controls, fallback preview and 3D scene | [Showcase](../src/components/showcase/routebridge-showcase.tsx) |
| Signed-in frame | Role navigation, unread count, account controls, search and sidebar | [AppShell](../src/components/layout/app-shell.tsx) |
| Server pages | Check access, resolve URL parameters and load the page's initial data | [Student dashboard](../src/app/dashboard/page.tsx) |
| Client workspaces | Hold filter choices, selected rows, dialogs and draft form values | [Operator route board](../src/app/operator/routes/route-board.tsx) |
| Maps | Load Leaflet on the client, draw route geometry and bind stop markers | [Loader](../src/components/maps/route-map-loader.tsx) and [map](../src/components/maps/route-map.tsx) |
| Reusable interaction | Search inputs, selects and form feedback | [UI components](../src/components/ui/) |

A stop can be previewed without changing stored data. In [Active Journey](../src/app/driver/active/active-journey.tsx), previewing changes the selected marker. **Use this stop** changes the draft. **Update progress** submits it. A preview chosen before Leaflet is ready is applied when the controls arrive.

## 3. Backend architecture

[Role access](../src/lib/supabase/roleAccess.ts) resolves the signed-in user and their application profile. It checks the allowed roles, active flag and any student, parent or driver prerequisites. [Server Actions](../src/app/actions/) repeat authorization on writes and validate input. Hiding buttons is only a presentation decision.

[The server client](../src/lib/supabase/server.ts) chooses one adapter. Both paths use similar queries and named procedures. Their implementations differ.

| Concern | Local JSON | Supabase |
| --- | --- | --- |
| Identity | Signed local cookie and stored session version | Supabase Auth with server-side cookies |
| Reads and writes | Subset of query and RPC behavior in [local client](../src/lib/local/client.ts) | PostgREST, grants, row policies and SQL functions |
| Concurrency | Process-local queue for serialized operations | Database transactions, row locks and triggers |
| Service time | Karachi date, optional demo hour | Karachi service clock without the demo override |
| Capacity | Calculated from vehicle and bookings | Stored in `seat_capacity` and synchronized by triggers |
| Reset | Super admin can rebuild the local dataset | No equivalent application reset |

The adapters do not synchronize. Changing modes does not migrate accounts, passwords or journeys.

## 4. Repository structure

- [Page directory](../src/app/README.md) maps all 33 page patterns to their audiences.
- [Components](../src/components/) contain the shared UI, forms, maps and showcase.
- [Server modules](../src/lib/README.md) cover the clock, matching, access and storage.
- [Database migrations](../supabase/migrations/) define the schema and database operations.
- [Tests](../tests/) exercise application logic, browser flows and database behavior.
- [Checks](../.github/workflows/checks.yml) run the three CI jobs.

## 5. Data model

```mermaid
erDiagram
    COLLEGES ||--o{ STUDENTS : enroll
    STUDENTS ||--o{ PARENTS : linked
    COLLEGES ||--o{ ROUTES : offer
    OPERATORS ||--o{ ROUTES : operate
    ROUTES ||--o{ STOPS : contain
    ROUTES ||--o{ TRIPS : schedule
    TRIPS ||--o{ BOOKINGS : receive
    STUDENTS ||--o{ BOOKINGS : request
    STUDENTS ||--o{ MISSED_BUS_REQUESTS : report
    MISSED_BUS_REQUESTS ||--o{ ALTERNATIVE_RECOMMENDATIONS : generate
    MISSED_BUS_REQUESTS o|--o{ BOOKINGS : originate
    PUBLIC_TRANSPORT_ROUTES ||--o{ PUBLIC_TRANSPORT_STOPS : contain
```

This diagram shows domain relationships. See the [schema](../supabase/migrations/20261212000100_create_routebridge_schema.sql) and later migrations for exact foreign keys and nullability.

| Record group | Meaning |
| --- | --- |
| `users`, `students`, `parents`, `drivers` | A profile carries the role. A parent record links to a student user. Student and driver records carry verification state. |
| `colleges`, `college_partnerships` | An agreement runs from a source college to a partner and can restrict routes and expiry. |
| `operators`, `vehicles`, `routes`, `stops` | Operator, fleet, route endpoints, geometry and ordered pickup locations. |
| `trips`, `seat_capacity`, `trip_progress` | A dated departure, assigned vehicle and driver, seat counts and manually reported progress. |
| `missed_bus_requests`, `alternative_recommendations` | The original trip and pickup, plus ranked shuttle, public information and help entries. |
| `bookings`, `approvals` | A passenger's request for one trip and the separate decision used for emergency transport. |
| `public_transport_routes`, `public_transport_stops` | Provider and stop information maintained separately from college seat inventory. |
| `notifications`, `incidents`, `audit_logs` | Recipient messages, operational reports and recorded administrative events. |

## 6. API contracts

The three [auth handlers](../src/app/api/auth/) accept POST requests. The UI uses the login and registration handlers. Workspace sign-out uses a [Server Action](../src/app/actions/auth.ts) that redirects to the login page. The separate logout handler returns JSON. Operational forms call Server Actions. Database function names are internal to the data client. [Integration](INTEGRATION.md) lists the call sites, input names and error handling.

## 7. End-to-end workflows

**Direct booking.** The route detail page collects a trip and pickup. The server submits a direct request. A reviewer sees a pending or waitlisted entry. An approved booking can appear on the driver's manifest without a missed-bus report.

**Missed service.** The [report action](../src/app/actions/missedBus.ts) stores an open report. [Recommendation generation](../src/lib/supabase/recommendations.ts) ranks candidates and persists the options. When a report has been saved without options, the [read path](../src/lib/supabase/missedBus.ts) can retry generation. Approval connects the resolved report to a booking.

**Updates.** Actions revalidate affected page paths. The student, driver and parent can refresh their pages to see saved changes. The tour, charts and route markers do not supply a live telemetry feed.

## 8. Configuration and deployment

Run the [local quickstart](../README.md#getting-started) for a walkthrough. The [Next.js configuration](../next.config.ts) builds standalone output. A private JSON demo needs a writable filesystem and a single process. Shared deployment requires a configured Supabase project, account provisioning and checks against its policies. See [mode-specific limits](../supabase/README.md#coverage-and-gaps).
