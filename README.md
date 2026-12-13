<div align="center">

# RouteBridge

### Verified college transport fallback

<p>
When the bus is missed, the journey should not stop.
</p>

<div align="center">

[![Live Demo](https://img.shields.io/badge/Live-Demo-brightgreen?style=for-the-badge&logo=vercel)](https://routebridge.elegantinterior.com.pk/)
[![Demo Video](https://img.shields.io/badge/Demo-Video-red?style=for-the-badge&logo=youtube)](https://youtu.be/GDPpFSmHtS0)

</div>



<p>
A role-based college transportation coordination platform for verified students, colleges, operators, drivers and parents.
</p>

<p>
  <img src="https://img.shields.io/badge/Next.js-16-black?logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Three.js-3D-black?logo=threedotjs" alt="Three.js" />
  <img src="https://img.shields.io/badge/Local%20Demo%20Data-JSON-F4C542" alt="Local demo data" />
</p>

</div>

## About RouteBridge

RouteBridge is an approval-based college transportation coordination platform.

It helps verified students when they miss their regular college shuttle. Instead of leaving students uncertain or stranded, RouteBridge provides controlled and verified fallback transport options.

The platform connects:

- Students
- Parents and guardians
- College administrators
- Transport operators
- Drivers
- Partner colleges
- Public transport administrators
- Super administrators

RouteBridge focuses on verification, approved routes, seat availability, human approval, driver manifests, parent visibility, notifications and incident reporting.

## Problem Statement

When a student misses a college shuttle, several problems can occur:

- The student does not know which alternative transport is safe.
- The college may not know that the student is stranded.
- Parents cannot see the student’s current transport status.
- Operators and drivers do not share one coordinated workflow.
- Available seats in other approved vehicles may remain unused.
- Public transport information is disconnected from the college approval process.
- Unapproved transport creates safety and accountability risks.

RouteBridge solves this by converting a missed-bus situation into a verified, visible and approval-based workflow.

## How RouteBridge Works

1. The student creates an account.
2. The college verifies the student information.
3. The student views approved routes, stops and schedules.
4. The student reports a missed bus.
5. Eligible fallback options are ranked.
6. The college administrator or operator reviews the request.
7. Seat availability is checked.
8. The request is approved or rejected by a responsible person.
9. Approved passengers are added to the driver manifest.
10. The driver records boarding, no-show or drop-off.
11. Parents see the linked student’s transport status.
12. Relevant notifications and incidents are shared with the correct roles.

## Transport Priority

RouteBridge follows a controlled fallback priority:

1. Same-college transport
2. Approved partner-college transport
3. College emergency transport
4. Public transport information
5. Parent or college-admin assistance

Public transport is information-only. RouteBridge does not sell tickets or process public transport payments.

## Core Features

### Student

- Verified student account
- Approved college routes
- Route and stop details
- Route map
- Departure and arrival times
- Seat availability
- Missed-bus request
- Emergency transport request
- Booking status
- Notifications

### Parent or Guardian

- Linked student profile
- Trip status
- Current stop and boarding status
- Missed-bus request visibility
- Emergency transport approval visibility
- Incident updates
- Relevant notifications

### Driver

- Assigned trips
- Route and stop sequence
- Approved passenger manifest
- Boarding status
- No-show status
- Drop-off status
- Incident reporting

### Operator

- Vehicles
- Drivers
- Routes
- Stops
- Scheduled trips
- Booking requests
- Seat capacity
- Incidents
- Operational notifications

### College Administrator

- Student verification
- Booking approval and rejection
- Emergency transport approval
- Route visibility
- College partnerships
- Incident management
- College-specific notifications

### Partner Administrator

- Partner transport relationships
- Shared routes
- Shared capacity
- Partnership status
- Partner notifications

### Public Transport Administrator

- Information-only public routes
- Public stops
- Schedules
- Fare information
- Safety notes
- Public transport information management

### Super Administrator

- System oversight
- Audit information
- Platform-level activity
- Role and access monitoring

## 3D Product Showcase

RouteBridge includes an interactive 3D product showcase inspired by the real transport journey.

The showcase includes:

- Realistic RouteBridge shuttle van
- Front windshield and side windows
- RouteBridge roof branding
- 3D roads
- Bus-stop shelters
- Route markers
- Animated route lines
- Scroll-based van movement
- Stop details
- Request and approval panels
- Driver manifest
- Parent visibility
- Notification timeline

The 3D showcase visually explains the complete RouteBridge workflow from a missed bus to a coordinated college arrival.

## Seat and Booking Lifecycle

The prototype demonstrates the following seat lifecycle:

```text
Available
   ↓
Request submitted
   ↓
Pending approval
   ↓
Approved
   ↓
Seat reserved
   ↓
Passenger boarded
   ↓
Completed or released
```

Seat information is shown before approval. Approval is not automatic. Cancellation, no-show and completion states can release or update capacity according to the demo workflow.

## Security

The local prototype includes:

- Bcrypt password hashing
- No raw passwords in the demo data
- Signed session tokens
- Server-side role authorization
- Role-based data filtering
- Input validation
- Login attempt rate limiting
- Demo data without real personal information
- Environment files are excluded through `.gitignore`. Demo JSON data is intentionally included for offline hackathon judging.

This project is a hackathon prototype and should receive additional infrastructure and security review before production use.

## Technology Stack

### Frontend

- Next.js
- React
- TypeScript
- Tailwind CSS
- Custom CSS
- Lucide React

### Backend and Application Logic

- Next.js Server Actions
- Next.js API routes
- Local JSON demo data
- Zod validation
- Signed session authentication
- Bcrypt password hashing

### Maps and Visualization

- Leaflet
- React Leaflet
- Three.js
- GSAP
- Custom SVG route visualizations


### Development Tools

- Node.js
- npm
- ESLint
- TypeScript compiler
- Git
- GitHub

## Project Structure

```text
routebridge/
├── data/
│   └── routebridge.local.json
├── public/
│   ├── routebridge-logo.svg
│   ├── routebridge-shuttle.png
│   └── favicon.ico
├── src/
│   ├── app/
│   │   ├── actions/
│   │   ├── api/
│   │   ├── admin/
│   │   ├── dashboard/
│   │   ├── driver/
│   │   ├── login/
│   │   ├── missed-bus/
│   │   ├── notifications/
│   │   ├── operator/
│   │   ├── parent/
│   │   ├── public-transport/
│   │   ├── routes/
│   │   ├── signup/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── auth/
│   │   ├── bookings/
│   │   ├── layout/
│   │   ├── maps/
│   │   ├── showcase/
│   │   └── ui/
│   └── lib/
│       ├── local/
│       ├── security/
│       ├── three/
│       ├── maps/
│       └── validation/
├── .env.local
├── .gitignore
├── next.config.ts
├── package.json
├── package-lock.json
└── README.md
```

## Run the Project Locally

### Requirements

- Node.js 20 or newer
- npm
- Git

### Clone the repository

```bash
git clone https://github.com/muhammad-waqas99/routebridge.git
cd routebridge
```

### Install dependencies

```bash
npm install
```

### Configure environment variables

Create a `.env.local` file in the project root:

```env
ROUTEBRIDGE_SESSION_SECRET=replace-with-a-long-random-secret
```

The local JSON demo mode does not require Supabase for the main demo flow.

### Start development server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

If port `3000` is already in use:

```bash
npx next dev -p 3005 -H 0.0.0.0
```

Then open:

```text
http://localhost:3005
```

### Verify the project

```bash
npm run lint
npx tsc --noEmit
npm run build
```

### Run the production build

Because the project uses standalone output:

```powershell
$env:PORT="3000"
$env:HOSTNAME="0.0.0.0"
node .next/standalone/server.js
```

## Demo Data

The hackathon prototype uses local JSON data for demonstration.

Demo data contains:

- Users
- Roles
- Colleges
- Operators
- Drivers
- Vehicles
- Routes
- Stops
- Trips
- Bookings
- Missed-bus requests
- Emergency transport requests
- Notifications
- Incidents

The local demo data does not represent production persistence. A production deployment should use a persistent database and a proper server-side storage layer.

## Project Scope Boundaries

RouteBridge does not provide:

- Payments
- Ticket checkout
- Public transport ticket purchasing
- Ride-hailing
- Live GPS tracking
- Live traffic data
- Automatic booking confirmation
- Unverified transport access
- AI chatbot
- Voice AI

## Hackathon Context

RouteBridge was created as a solo project for HackOdisha 6.0.

The project focuses on solving a practical college transportation problem through:

- Verification
- Human approval
- Route visibility
- Seat coordination
- Driver boarding workflow
- Parent visibility
- Role-based access
- Incident and notification management

The project is designed as a functional hackathon prototype and product demonstration.

## Creator

<div align="center">

### Muhammad Waqas

Solo Hackathon Participant  
HackOdisha 6.0

</div>

## License

No production license has been defined for this prototype yet. Contact the creator before reusing the project commercially.

---

<div align="center">

RouteBridge  
Verified college transport fallback

</div>
