# RouteBridge · Optimization and validation

[Overview](../README.md) · [Example scenarios](SCENARIOS.md) · [Ranking implementation](../src/lib/transportRanking.ts)

RouteBridge ranks existing departures for an individual missed-bus report. It does not generate timetables, optimize fleet assignments or simulate passenger demand. The [recommendation writer](../src/lib/supabase/recommendations.ts) stores the order in `rank`, includes a reason for each option and sets `score` to null.

## 1. Candidate selection

The [service clock](../src/lib/serviceClock.ts) uses Asia/Karachi. The local demo override changes the time of day while retaining today's date.

| Check | Rule |
| --- | --- |
| Original trip | The [report action](../src/app/actions/missedBus.ts) accepts today's scheduled, boarding or in-progress service on an active, non-emergency route at the verified student's college. Reporting does not require a prior booking. |
| Replacement trip | Exclude the original trip. Use a future scheduled or boarding departure on the current service day. A trip already in progress cannot be booked as the replacement. |
| College | Use the student's college or a valid agreement from that college to the route's college. The reverse direction does not follow automatically. |
| Agreement | Require active status and a permitted route. In the [local rules](../src/lib/local/partnershipRules.ts), an expiry must be strictly in the future if set. A missing or empty route list permits all routes within that agreement. |
| Destination | Trim and lowercase both destination names. Require a nonempty exact match. Two different names for the same campus can fail this check. |
| Capacity | Exclude shuttle candidates with zero or fewer available seats from ranking. A later booking can still encounter a full trip. |
| Emergency | Use a separate vehicle on an emergency route at the student's college. Use pickup sequence 1 and require approval. |

The [local client](../src/lib/local/client.ts) and [SQL functions](../supabase/migrations/20261231000100_transport_fallback.sql) prepare candidates. SQL also joins active vehicles, verified operators and verified drivers for eligible services. Local emergency checks include the assigned driver and vehicle. The [application ranker](../src/lib/transportRanking.ts) then removes the original trip, checks the destination and filters pickups. The SQL reservation function does not calculate walking time.

## 2. Pickup estimate and order

[Recommendation generation](../src/lib/supabase/recommendations.ts) loads the original pickup and candidate stops in sequence order. The [ranker](../src/lib/transportRanking.ts) excludes the terminal stop. For each remaining candidate pickup, it estimates straight-line distance from the **reported pickup**, not the student's current device location.

```text
remaining minutes = departure HH:mm − current HH:mm
required minutes  = ceil(distance in metres / 70) + 2
reachable         = required minutes <= remaining minutes
```

Distance uses a local approximation with latitude and longitude in radians, mean-latitude longitude adjustment and an Earth radius of 6,371,000 metres. The result is rounded to metres. The display rounds longer distances to the nearest ten metres.

- The estimate assumes 70 metres per minute plus two minutes of margin. It compares against the trip's departure, even for a later intermediate stop.
- Missing coordinates keep the pickup eligible with a distance warning. Known distances sort first within a group. Distances under 30 metres display as nearby.
- Among reachable pickups, choose the nearest first, breaking ties by sequence. The regular form can offer multiple pickups. Emergency transport uses only sequence 1.
- Sort trips by service group, then pickup distance, earlier departure, greater available capacity and finally trip ID. The groups are same college, partner college and emergency.
- Append up to two active public services ordered by name, then one college help card. These informational cards have no shuttle booking action. Their presence does not establish geographic suitability.

The stored rank reflects the initial result. When reading a report, the application checks candidates again and can show an unavailable option or an approval status. It does not rebuild the complete stored order on every refresh.

## 3. Worked example

Use the [clean seed](../src/lib/security/localSeed.ts), 07:15 PKT and Eastfield Main Gate on the 07:10 Eastfield Partner Connector. The destination is Northbridge College.

| Order | Result | Why |
| --- | --- | --- |
| 1 | Northbridge Express Corridor, 08:00 | Same college. Civic Center Stop is about 1,950 m away. The estimate is 30 minutes with 45 minutes remaining. |
| 2 | Eastfield Campus Link, 08:10 | Partner service from the original gate. It is closer, but college group takes precedence. |
| 3 | Northbridge Emergency Shuttle, 08:25 | Fixed pickup at Civic Center Stop. A reviewer must approve the request. |
| 4 | Demo City Connector | First active public service by name. |
| 5 | Eastfield Loop Bus | Second active public service by name. |
| 6 | College admin help | Contact guidance after transport options. |

**Why the 07:25 bus is missing.** Northbridge Main Corridor has only ten minutes remaining. Its non-terminal pickups are too far from Eastfield Main Gate under the walking rule. Eastfield Main Corridor goes to Eastfield Institute. Northbridge West Feeder has no departure in the reset dataset.

The 08:00 Express is scheduled to reach Civic Center Stop at 08:08. The ranker uses 08:00 for its time budget. No walking directions, traffic measurements or street-level accessibility data enter the calculation.

## 4. Capacity and approval

```mermaid
stateDiagram-v2
    [*] --> requested
    [*] --> waitlisted
    requested --> approved
    requested --> rejected
    requested --> cancelled
    requested --> waitlisted : SQL review finds no seat
    waitlisted --> approved : Manual review with capacity
    waitlisted --> rejected
    waitlisted --> cancelled
    approved --> cancelled
    approved --> boarded
    approved --> no_show
    boarded --> completed
```

This diagram covers ordinary booking outcomes. Emergency requests use a pending approval record. A successful emergency decision creates an approved booking with the fixed pickup. Repeating a completed emergency decision is rejected.

| Behavior | Local JSON | PostgreSQL |
| --- | --- | --- |
| New ordinary request | A `requested` booking already holds a seat. | A pending request does not reserve capacity. Approval checks the remaining seats. |
| Counted against capacity | `requested`, `approved`, `boarded` | `approved`, `boarded`, `completed`, `no_show` |
| Concurrent writes | A single process serializes operations on the JSON file. | SQL uses row locks and capacity triggers. |
| Waitlist | A reviewer must approve after capacity opens. | A reviewer must approve after capacity opens. |

Capacity sources are the [local client](../src/lib/local/client.ts), [SQL seat rebuild](../supabase/migrations/20261212000100_create_routebridge_schema.sql) and [review function](../supabase/migrations/20261212001600_fix_operational_verification.sql). A remaining-seat counter can differ between modes for the same history.

## 5. Report lifecycle

A saved report starts as `open` and moves to `matching` after recommendation creation. The student can have only one active report in the normal submission flow. A pending booking, waitlist entry or emergency review can block closing it. Rejection or cancellation of a pending request leaves other options available while the report remains active. Successful approval resolves the report and links its booking.

The [local store](../src/lib/local/store.ts) expires open or matching reports when it prepares data and finds an original trip from an earlier service day. In Supabase mode, [loading the missed-bus page](../src/lib/supabase/missedBus.ts) calls `expire_my_missed_requests` before reading active reports. Refresh an open page after a service-day change.

The driver records passenger status separately from trip progress. Selecting a stop, moving a progress slider or completing a trip is not proof that a particular passenger boarded.

## 6. Verification

| Check | Evidence |
| --- | --- |
| Midnight, expiry of a departure and demo time | [Service clock tests](../tests/serviceClock.test.mjs) |
| Pickup selection, full trips, destination mismatch, order and emergency stop | [Ranking tests](../tests/ranking.test.mjs) |
| Agreement direction, expiry and decisions | [Partnership tests](../tests/partnership.test.mjs) |
| Last seat, cancellation and manual approval | [Local seat test](../tests/seats.test.mjs) and [PostgreSQL concurrency test](../tests/postgres.mjs) |
| Report closure and emergency approval | [SQL regression](../tests/transport.sql) and [Supabase journeys](../tests/supabase.mjs) |

These tests check the implementation against fixtures. They cannot validate whether a real pedestrian can reach a stop safely or how a real transport service performs.
