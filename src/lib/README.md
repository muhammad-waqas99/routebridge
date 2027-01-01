# RouteBridge backend

[Overview](../../README.md) · [Integration](../../docs/INTEGRATION.md) · [Supabase](../../supabase/README.md)

The backend runs inside the Next.js application. Start it with the same command as the UI. The repository root contains the package manifest and the data file used by development.

## Code paths

| Module | Responsibility |
| --- | --- |
| [Data mode](dataMode.ts) and [server client](supabase/server.ts) | Select local or Supabase storage and check required settings |
| [Role access](supabase/roleAccess.ts) | Map eight roles to starting pages and check verification, links and account state |
| [Auth endpoints](../app/api/auth/) and [student profile](supabase/studentProfile.ts) | Register and sign in students, complete missing profile data and sign out |
| [Clock](serviceClock.ts) and [route queries](supabase/routes.ts) | Resolve the service day and future departures |
| [Missed bus](supabase/missedBus.ts), [recommendations](supabase/recommendations.ts) and [ranking](transportRanking.ts) | Load reports, choose eligible pickups, store results and refresh availability |
| [Bookings](supabase/bookings.ts) | Read bookings and manifests, request seats and submit review and driver actions |
| [Operations](../app/actions/operations.ts) | Validate fleet changes, partnerships, incident reports, progress and administrative actions |
| [Local client](local/client.ts) and [store](local/store.ts) | Implement local queries, procedure dispatch and JSON persistence |

## Data and history

Development uses a writable [local database](../../data/routebridge.local.json) by default. The local store can generate dated copies of configured trip templates and expire older active reports. This can change the tracked JSON during ordinary use. Keep working data separate from documentation and source changes.

A **local reset** rebuilds the dataset from [localSeed.ts](security/localSeed.ts). It can discard accounts, bookings, approvals, incidents and history. Use a separate checkout for repeatable demonstrations. A custom reset password must have at least eight characters. A shorter nonblank setting can hide quick login while the seed still uses its default password.

The local adapter uses [password hashing](security/password.ts) and a [signed session](security/session.ts) with a session version and a 24-hour lifetime. The development signing secret can change after a restart. The local write queue and [rate limiter](security/rateLimit.ts) exist within one process. Multiple writers do not share that queue.

## Private standalone demo

After `npm ci` and `npm run build`, run this in PowerShell from the root. Choose a free loopback port. The standalone copy has its own data file under `.next/standalone/data`. Rebuilding can replace that copy.

```powershell
$env:HOSTNAME = "127.0.0.1"
$env:PORT = "3000"
$env:ROUTEBRIDGE_DATA_MODE = "local"
$env:ROUTEBRIDGE_DEMO_TIME = "07:15"
$env:ROUTEBRIDGE_SESSION_SECRET = node -p "require('node:crypto').randomBytes(32).toString('hex')"
Copy-Item .next/static .next/standalone/.next/ -Recurse -Force
Copy-Item public .next/standalone/ -Recurse -Force
node .next/standalone/server.js
```

Open [login](http://127.0.0.1:3000/login). Use a private process with a writable filesystem. The generated secret is new each time you run the snippet. Do not expose a local demo containing the default accounts as a shared production service.

## Verification

Run `npm test` for the clock, ranking, partnerships, data mode and local seat concurrency. The [browser fixture](../../tests/browser/demo.ts) makes a temporary standalone copy per worker, restores the built JSON and starts a fresh process per test. It uses loopback port 3197 plus the worker index. This prevents sign-in attempts and earlier edits from carrying over across scenarios.

For SQL checks, see the [disposable database procedures](../../supabase/README.md#verification). A passing local browser flow alone does not confirm the permissions of a hosted database.
