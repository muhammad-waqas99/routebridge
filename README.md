# RouteBridge

[![Live Demo](https://img.shields.io/badge/Live-Demo-16834A?style=for-the-badge)](https://routebridge.elegantinterior.com.pk/)
[![Demo Video](https://img.shields.io/badge/Demo-Video-B91C1C?style=for-the-badge&logo=youtube)](https://youtu.be/GDPpFSmHtS0)

**College transport after a missed shuttle**

Find another pickup, request a seat and follow the decision through boarding.

[![HackOdisha 6.0](https://img.shields.io/badge/HackOdisha-6.0-174A57?style=for-the-badge)](https://github.com/muhammad-waqas99/routebridge)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=nextdotjs)](package.json)
[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](tsconfig.json)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-145B48?style=for-the-badge&logo=supabase)](supabase/README.md)
[![Checks](https://github.com/muhammad-waqas99/routebridge/actions/workflows/checks.yml/badge.svg?branch=feature%2Froutebridge-experience)](https://github.com/muhammad-waqas99/routebridge/actions/workflows/checks.yml)

## Overview

A student misses the 07:10 shuttle at Eastfield Main Gate. Another bus leaves at 07:25, but its pickup is too far away. RouteBridge checks which later shuttles serve the same destination, which stops the student could reach and who can approve a seat. The assigned driver sees approved passengers. A linked parent can check what happened.

Start with the [problem and solution](docs/PROBLEM_STATEMENT_AND_SOLUTION.md), [run the demo](#getting-started) or try the [07:15 walkthrough](docs/SCENARIOS.md#1-miss-a-shuttle). The example and screenshot use the local demo. The hosted site and video may show a different revision.

![Student dashboard after a local reset, showing the next trip, seat count, route map and journey duration comparison](docs/images/student-dashboard.webp)

## Features

| Workspace | What you can do |
| --- | --- |
| Student | Compare routes and stops, request a regular seat, report a missed shuttle, review alternatives, cancel eligible bookings and edit contact details. |
| Parent or guardian | Inspect the linked student's journeys, trip activity, missed-bus reports and alerts. |
| Driver | Review assignments, start a trip, preview stops, save progress and delay, manage boarding, report incidents and complete a trip. |
| Operator | Manage routes, stops, schedules, vehicles and driver assignments. Review booking requests and incidents. |
| College admin | Verify students, review ordinary and emergency requests, inspect college services and manage partnerships. |
| Partner admin | Review agreements, shared routes, capacity and incident updates. Partner incident submission is local-only. |
| Public transport admin | Maintain service details, stops, fares and availability. Other workspaces can consult published information. |
| Super admin | Inspect accounts and audit activity, manage incidents and change account access in the demo. Reset data in local mode. |

The [page directory](src/app/README.md) covers the public tour, sign-in and account states as well as the eight workspaces. The home page's 17 story stops illustrate the product. They are separate from the stops on actual routes.

## How it works

1. A student signs up with a verified college and waits for enrollment review.
2. **Find routes** opens ordinary services at that college. **Missed my bus** starts a different flow using the original trip, pickup and reason.
3. RouteBridge ranks eligible same-college, partner and emergency shuttles. It also lists public transport information and college help.
4. A reviewer decides whether to grant the seat. A pending request or waitlist entry is insufficient for boarding.
5. The driver records boarding and completion or a no-show. The student and linked parent can review the updates.

The maps show scheduled routes and stops. Progress comes from driver updates. RouteBridge does not sell tickets, take payments, dispatch taxis, track GPS or predict traffic.

## Technology stack

| Area | Implementation |
| --- | --- |
| Application | Next.js 16 App Router, React 19, TypeScript 5 |
| Interface | Tailwind CSS 4, page styles, Outfit, Lucide React |
| Maps and showcase | Leaflet, OpenStreetMap tiles, Three.js |
| Server | Node.js 24, Next.js Route Handlers and Server Actions, Zod |
| Data | Local JSON demo or Supabase Auth and PostgreSQL |
| Verification | Node test runner, Playwright, axe, ESLint, TypeScript, PostgreSQL and Supabase CI jobs |

## Architecture

```mermaid
flowchart TD
    UI[Browser] --> Pages[Next.js pages]
    UI --> Auth[Auth endpoints]
    UI --> Actions[Server Actions]
    Pages --> Access[Role and access checks]
    Actions --> Access
    Access --> Client[Server data client]
    Auth --> Client
    Client -->|local| Demo[Local adapter]
    Demo --> JSON[(Demo JSON)]
    Client -->|supabase| DB[Supabase Auth and PostgREST]
    DB --> SQL[(PostgreSQL)]
```

One application serves the pages and handles requests. See [architecture](docs/architecture.md) for the data model and [server code](src/lib/README.md) for the differences between modes.

## Demo data

These counts describe a [clean local reset](src/lib/security/localSeed.ts). The tracked JSON file can contain previous trips and activity. The SQL fixtures are separate.

| Data | After reset |
| --- | --- |
| Accounts | 18 across eight roles, including five students and two parents |
| Transport providers | Two colleges, two operators, one partnership |
| Fleet | Two drivers and three vehicles with 20, 18 and 24 seats |
| College transport | Seven routes, 20 stops and six scheduled trips |
| Public information | Two services and three stops |
| Booking history | Zero bookings, missed-bus reports and approvals |

At 07:15 PKT, reporting the **Eastfield Partner Connector** from **Eastfield Main Gate** produces six options after reset. Northbridge Express ranks first even though the partner shuttle leaves from the reported stop. [See the calculation](docs/OPTIMIZATION_AND_VALIDATION.md#3-worked-example).

## Repository structure

```text
src/app/           Pages, auth endpoints and Server Actions
src/components/    Shared UI, maps, forms and 3D showcase
src/lib/           Access, clock, ranking, data adapters and local seed
data/              Writable local demo database
public/            Logo, preview image and fonts
supabase/          SQL migrations, configuration and fixtures
tests/             Unit, browser and database checks
docs/              Architecture, contracts, ranking and demo scenarios
.github/workflows/ GitHub Actions checks
```

## Getting started

Use Node.js 24 and npm. From a fresh checkout of the redesigned branch, run the following in PowerShell. Skip the first two commands if you are already in the project.

```powershell
git clone --branch feature/routebridge-experience https://github.com/muhammad-waqas99/routebridge.git
cd routebridge
npm.cmd ci
$env:ROUTEBRIDGE_DATA_MODE = "local"
$env:ROUTEBRIDGE_DEMO_TIME = "07:15"
npx.cmd next dev -H 127.0.0.1 -p 3000
```

Open [RouteBridge](http://127.0.0.1:3000/login). The direct Next.js command keeps the demo on loopback. The project's `npm run dev` script binds to all interfaces. Use a private environment with the bundled credentials.

For a repeatable walkthrough, use a disposable checkout. Sign in as **Super admin** and select **Reset local demo data**, then **Confirm reset**. **This replaces all local demo records**, including newly registered accounts. Back up `data/routebridge.local.json` first if it contains work you need. Use separate browser profiles for different roles.

### Local demo accounts

The default reset password is `12345678`. Quick login is available in local mode when no custom demo password is set. In the [demo picker](src/components/auth/login-form.tsx), select a role to fill the credentials, then choose **Sign in**. Double-clicking a role signs in immediately. These addresses describe demo fixtures only.

| Role | Email | Landing page |
| --- | --- | --- |
| Student | `student.one@routebridge.demo` | `/dashboard` |
| Parent | `parent.one@routebridge.demo` | `/parent` |
| Driver | `driver.one@routebridge.demo` | `/driver` |
| Operator | `operator.one@routebridge.demo` | `/operator` |
| College admin | `admin.northbridge@routebridge.demo` | `/admin/college` |
| Partner admin | `admin.eastfield@routebridge.demo` | `/admin/partner` |
| Public transport admin | `public.transport@routebridge.demo` | `/admin/public-transport` |
| Super admin | `super.admin@routebridge.demo` | `/admin/system` |

## API reference

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Register a student at a verified college |
| POST | `/api/auth/login` | Establish a session and return a destination |
| POST | `/api/auth/logout` | Sign out |

Bookings, approvals, transport updates and profile changes use Server Actions. See [integration](docs/INTEGRATION.md) for payloads, errors and action names.

## Configuration

| Variable | Behavior |
| --- | --- |
| `ROUTEBRIDGE_DATA_MODE` | `local` or `supabase`. Defaults to local outside production. Select explicitly in production. |
| `ROUTEBRIDGE_DEMO_TIME` | Local-only `HH:mm` override. The date still follows Asia/Karachi. Remove it and restart to use the actual time. |
| `ROUTEBRIDGE_DEMO_PASSWORD` | A nonblank value hides quick login. Use at least eight characters for a custom password on the next reset. Existing passwords stay unchanged until reset. |
| `ROUTEBRIDGE_SESSION_SECRET` | Private local signing secret. At least 32 trimmed characters in production local mode. Development can generate an ephemeral secret. |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL for Supabase mode. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable client key for Supabase mode. Keep privileged keys out of public variables. |

See the [private standalone guide](src/lib/README.md#private-standalone-demo) and [Supabase setup and limitations](supabase/README.md) before choosing a deployment mode.

## Development

Run these checks from the repository root after `npm ci`. Rebuild before running the browser suite after source changes.

```sh
npm test
npm run lint
npm run build
npx tsc --noEmit
npx playwright install chromium
npm run test:browser
```

With Chrome installed, set `$env:PLAYWRIGHT_CHANNEL = "chrome"` in PowerShell to use it instead of downloading Chromium. Browser tests run in a disposable copy of the standalone build. The [workflow](.github/workflows/checks.yml) also checks PostgreSQL and a temporary Supabase stack. See [verification and outstanding work](ROUTEBRIDGE_ROADMAP.md).

## Documentation

| Guide | Start here to understand |
| --- | --- |
| [Problem and solution](docs/PROBLEM_STATEMENT_AND_SOLUTION.md) | The student journey and project boundaries |
| [Architecture](docs/architecture.md) | Components, data model and request flow |
| [Integration](docs/INTEGRATION.md) | Auth contracts, forms and persistence |
| [Optimization and validation](docs/OPTIMIZATION_AND_VALIDATION.md) | Pickup estimates, sorting, capacity and approval rules |
| [Scenarios](docs/SCENARIOS.md) | Reproducible demos, expected results and tests |
| [Frontend](src/app/README.md) · [Backend](src/lib/README.md) · [Supabase](supabase/README.md) | Code locations, setup and known differences |

## Hackathon context

**Muhammad Waqas** built RouteBridge as a solo project for **HackOdisha 6.0**.
