# RouteBridge · Problem statement and solution

[Project overview](../README.md) · [Try the walkthrough](SCENARIOS.md) · [Decision rules](OPTIMIZATION_AND_VALIDATION.md)

## 1. Problem statement

A student arrives at Eastfield Main Gate after the 07:10 connector has left. A timetable can show another bus, but four questions remain.

- Does the next departure reach Northbridge College, and can the student reach its pickup in time?
- Can a Northbridge student use a service operated for a partner college?
- Does an available seat mean the driver can let this student board?
- How can a parent distinguish a request from an approved ride or an actual boarding?

In the [demo timetable](../src/lib/security/localSeed.ts), the 07:10 Eastfield Partner Connector and the 08:10 Eastfield Campus Link both leave Eastfield Main Gate for Northbridge College. The later trip belongs to the partner college, so a student needs an active agreement to use it. The 07:30 Eastfield Main Corridor leaves Eastfield Residential Gate for Eastfield Institute and cannot replace the missed ride to Northbridge.

## 2. Solution

RouteBridge connects a missed-bus report to a specific student, original trip and pickup. It proposes alternatives using service eligibility, destination, time, capacity and a walking estimate. Human reviewers control seat approval. A separate driver action records boarding.

There are two entry points. A student planning ahead can go directly to **Find routes**. A student who has missed a service can use **Missed my bus** to compare options across eligible colleges and request emergency review.

| Question | What the student sees | Who controls the decision |
| --- | --- | --- |
| Can I use the service? | Verification status and routes available to the signed-in student | College staff review enrollment. Agreement and route records control partner access. |
| Where should I go? | Proposed pickup, schedule and distance explanation when coordinates exist | The student chooses an eligible regular pickup. The emergency pickup is fixed. |
| Do I have a seat? | A booking status or pending emergency review | College or operator staff review ordinary requests. The college dashboard handles the emergency demo. |
| Has the passenger boarded? | Booking and journey updates | The assigned driver records the passenger outcome. |
| What if no shuttle works? | Public service details and college help | The student contacts the provider or college independently. |

## 3. Worked journey

At 07:15 in the clean local demo, **Aarav Khan** reports the missed Eastfield Partner Connector. Northbridge Express offers a pickup at Civic Center Stop. Eastfield Campus Link offers a pickup at the original gate. The same-college option ranks ahead of the partner service, but the student can decide that staying at the gate is more practical.

```mermaid
sequenceDiagram
    participant S as Student
    participant R as RouteBridge
    participant C as Reviewer
    participant D as Driver
    participant P as Linked parent
    S->>R: Report missed trip and pickup
    R-->>S: Eligible shuttles and information cards
    S->>R: Request a seat
    C->>R: Review request
    alt Approved
        R-->>D: Passenger appears on assigned manifest
        D->>R: Record boarding or no-show
        P->>R: Open family dashboard
        R-->>P: Show recorded journey activity
    else Rejected
        R-->>S: Show outcome and remaining options
    end
```

When a seat opens, a reviewer must still approve a waitlisted request. A reviewer can also reject it, and the student can cancel eligible bookings. See [booking states](OPTIMIZATION_AND_VALIDATION.md#4-capacity-and-approval).

## 4. What each team gains

| Audience | Intended benefit | Evidence in the application |
| --- | --- | --- |
| Student | Compare pickup choices before requesting a ride | [Alternative cards](../src/components/missed-bus/alternatives.tsx) |
| College and operator | Keep a review step between a request and boarding | [Booking review](../src/app/admin/requests/request-board.tsx) |
| Partner college | See the services and capacity covered by an agreement | [Partner network](../src/app/admin/partner/network.ts) |
| Driver and family | Distinguish scheduled service, boarding and trip progress | [Manifest](../src/app/driver/manifest/manifest-board.tsx) and [family journey panel](../src/app/parent/journey-panel.tsx) |
| Public transport admin | Publish service details for students to consult | [Service editor](../src/app/admin/public-transport/service-editor.tsx) |

## 5. Technology and scope

The [Next.js application](architecture.md) uses Leaflet for scheduled route maps and Three.js for the introductory tour. A local JSON adapter supports demonstrations. The Supabase path uses Auth, database policies and PostgreSQL functions for shared records.

The distance estimate does not account for road crossings, walking restrictions or traffic. A driver enters progress manually. Emergency transport refers to a configured college shuttle requiring approval. The application does not dispatch emergency responders or guarantee that a vehicle will arrive.

## 6. Project outcome

The project demonstrates a journey from a missed departure to an approved booking, driver manifest and linked parent update. [Browser and database tests](../ROUTEBRIDGE_ROADMAP.md) exercise different parts of this sequence. Reduced waiting time, safer journeys and improved attendance remain hypotheses. Measuring them would require real service data, a comparison period and passenger feedback.
