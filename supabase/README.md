# RouteBridge on Supabase

[Project setup](../README.md) · [Server modules](../src/lib/README.md) · [Application contracts](../docs/INTEGRATION.md)

RouteBridge can use Supabase Auth and PostgreSQL instead of the local JSON adapter. The eight quick-login accounts and the 07:15 demo walkthrough belong to local mode. Switching the backend does not copy that data into PostgreSQL.

## Files and migration order

| Source | Purpose |
| --- | --- |
| [config.jsonc](config.jsonc) | Project configuration for local Supabase tooling |
| [migrations](migrations/) | 19 ordered SQL migrations in this revision |
| [seed.sql](seed.sql) | SQL fixtures with demo identities and transport records |
| [PostgreSQL runner](../tests/postgres.mjs) | Empty test database, Auth stub, regression SQL and concurrent booking operations |
| [Supabase runner](../tests/supabase.mjs) | Isolated CI stack with real Auth users and PostgREST calls |

Apply migrations in filename order as a complete history. A later file can replace an earlier function. Reading the initial schema alone gives an incomplete picture.

| Migration group | Changes to inspect |
| --- | --- |
| `20261212000100`–`20261212000800` | Base schema, capacity triggers, college lookup, profiles, role access, verification, routes and missed-bus records |
| `20261212000900`–`20261212001300` | Booking requests, approval and driver flows, demo record alignment |
| `20261212001400`–`20261212001700` | Operations, access rules, booking guards, verification fixes and driver profile link |
| [`20261213000100`](migrations/20261213000100_complete_emergency_transport_confirmation.sql) | Emergency transport confirmation |
| [`20261231000100`](migrations/20261231000100_transport_fallback.sql) | Service clock, partner eligibility, report expiry, direct booking, approval checks, emergency decisions and report closure |

## Configure an application environment

1. Use an isolated development or staging project. Review the demo-specific migrations and fixtures before applying anything to an existing project.
2. Apply the migration history with the project's migration tooling. Provision Auth identities and corresponding application profiles. Ensure role-specific records, college associations and driver assignments refer to those identities.
3. Set the following values for the Next.js application. Replace both sample values. Use the publishable key, never an administrative key.

```dotenv
ROUTEBRIDGE_DATA_MODE=supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

4. Supply the public variables at build time and runtime. Restart development or rebuild after changing them. Open `/login` with an account from that project. If email confirmation is enabled, finish it before checking student verification.
5. Check access using different accounts. A verified student should see the relevant college's ordinary routes. Check reviewer scope, the assigned driver's manifest and the linked parent's visibility separately.

[Data mode](../src/lib/dataMode.ts) rejects missing Supabase settings. The [server client](../src/lib/supabase/server.ts) uses request cookies. [Session handling](../src/lib/supabase/proxy.ts) supports the Supabase path. The local demo time override is ignored in this mode.

## Verification

### PostgreSQL 17

Use a **fresh disposable local cluster** and an empty database named `routebridge_test`. The runner creates roles, installs an Auth stub, applies migrations, loads fixtures and changes the database clock function. Never run it against a shared database or a Supabase project.

With npm dependencies installed, a suitable local test user and `PGPASSWORD` supplied privately if needed, run from the repository root in PowerShell.

```powershell
$env:PGHOST = "127.0.0.1"
$env:PGPORT = "5432"
$env:PGUSER = "postgres"
$env:PGDATABASE = "routebridge_test"
node tests/postgres.mjs
```

The runner uses [postgres-auth.sql](../tests/postgres-auth.sql), all migrations, the SQL seed and [transport.sql](../tests/transport.sql). It creates an additional one-seat trip and uses independent sessions to check competing requests, duplicate prevention, cancellation and manual approval. Discard the cluster afterward.

### Supabase CI

The [workflow](../.github/workflows/checks.yml) initializes a disposable project in the runner's temporary directory, copies migrations, starts selected services and runs [tests/supabase.mjs](../tests/supabase.mjs). The test checks that it is in GitHub Actions and that the API and database addresses are local.

The test creates nine temporary Auth users, substitutes their IDs into the application portion of the SQL fixture and sets a test clock of 07:26. It adjusts a departure for its scenario. It signs in as student, college admin, driver and parent, then checks a same-college journey and an emergency journey. Assertions include the resolved report, one matching approved manifest entry, emergency pickup, rejection of a repeated emergency decision and a parent notification. The workflow stops the stack even after a failed test.

## Coverage and gaps

- [SQL capacity](migrations/20261212000100_create_routebridge_schema.sql) counts approved, boarded, completed and no-show bookings. The JSON demo also holds requested seats and drops completed and no-show bookings from the active count. See [capacity and approval](../docs/OPTIMIZATION_AND_VALIDATION.md#4-capacity-and-approval).
- The local super admin reset is unavailable in Supabase mode. [Partner incident submission](../src/app/admin/incidents/page.tsx) is also limited to the local demo.
- [Account activation](../src/app/actions/operations.ts) updates another user's `is_active` value. The [student profile policy](migrations/20261212000300_allow_student_profile_creation.sql) covers self-updates, and the [operational users policy](migrations/20261212001400_complete_routebridge_operations.sql) grants scoped reads. The checked migrations do not show a matching cross-account super admin update policy. Treat that operation as a gap until tested and resolved with a suitably scoped policy or procedure.
- The Supabase test exercises database calls directly. It does not run all eight browser workspaces against Supabase. The browser suite uses local JSON. A passing disposable stack does not verify an existing hosted project.
