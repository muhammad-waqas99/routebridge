# Frontend and backend integration

[Overview](../README.md) · [Architecture](architecture.md) · [Page directory](../src/app/README.md)

## 1. Communication

The [login](../src/components/auth/login-form.tsx) and [signup](../src/components/auth/signup-form.tsx) forms send same-origin JSON requests. The [workspace sign-out form](../src/components/layout/app-shell.tsx) calls the [logout Server Action](../src/app/actions/auth.ts), which redirects to `/login`. Clients that need a JSON response can call `POST /api/auth/logout` separately.

Operational forms use Next.js Server Actions. Server pages and actions use the [server data client](../src/lib/supabase/server.ts). A local adapter implements the queries used by the demo. In Supabase mode the application uses the project's Auth and PostgREST services.

There is no separate transport REST server. Do not build integrations against generated Server Action identifiers. They belong to the Next.js build.

## 2. HTTP endpoints

| Method and path | Request body | Successful response |
| --- | --- | --- |
| [POST `/api/auth/register`](../src/app/api/auth/register/route.ts) | `fullName`, `email`, `password`, `collegeId`, `studentNumber` | `redirectTo` when signed in or a confirmation `message` |
| [POST `/api/auth/login`](../src/app/api/auth/login/route.ts) | `email`, `password` | `redirectTo` for the account state |
| [POST `/api/auth/logout`](../src/app/api/auth/logout/route.ts) | No body required | `{"ok":true}` |

Send JSON with `Content-Type: application/json`. The handlers return JSON with `Cache-Control: no-store`. A `redirectTo` value is a path for the caller to open. Preserve cookies when making subsequent requests.

### Sign in and sign out

With the private demo running, execute this in PowerShell. The session belongs to this PowerShell client. It does not sign a separate browser window in.

```powershell
$base = "http://127.0.0.1:3000"
$body = @{ email = "student.one@routebridge.demo"; password = "12345678" } | ConvertTo-Json
$result = Invoke-RestMethod -Uri "$base/api/auth/login" -Method Post -ContentType "application/json" -Body $body -SessionVariable session
$result.redirectTo
Invoke-RestMethod -Uri "$base/api/auth/logout" -Method Post -WebSession $session
```

The verified demo student receives `{"redirectTo":"/dashboard"}`. An inactive account goes to `/account-pending?reason=inactive`. A pending or rejected student goes to `/verification-pending`. A pending or rejected driver or a parent without a link goes to `/account-pending`. A missing application profile leads to `/unauthorized`.

### Register a student

Use fresh values on a disposable local database. This example uses Northbridge College's local identifier.

```json
{
  "fullName": "Guide Student",
  "email": "guide.student@routebridge.demo",
  "password": "local-example-only",
  "collegeId": "20000000-0000-0000-0000-000000000001",
  "studentNumber": "GUIDE-127"
}
```

Registration requires a trimmed name of at least two characters, a valid email, a password of at least eight characters, a verified college ID and a trimmed student number of 3–50 characters. There is no role field for choosing an administrator account.

- With a session, the handler creates the student profile and returns `{"redirectTo":"/verification-pending"}`.
- Without a session, it returns `{"message":"Account created. Confirm your email, then sign in to continue verification."}`. Login can finish profile creation using the stored student metadata.
- College verification is a separate step after account creation.

For a duplicate check, submit the example again with a different email but the same college and student number. The local demo returns HTTP 409 with this response.

```json
{
  "fieldErrors": {
    "studentNumber": "This student number is already registered for the selected college."
  },
  "message": "This student number is already registered for the selected college."
}
```

### Errors and request limits

| HTTP status | Typical cause | Client behavior |
| --- | --- | --- |
| 400 | Invalid input, unknown college or profile creation error | Show `message` or field-specific `fieldErrors` when present. |
| 401 | Incorrect login credentials | Allow the user to correct the credentials. |
| 409 | Student number already registered at that college | Correct the number or sign in with the existing account. |
| 429 | Request limit reached | Follow the `Retry-After` response header in seconds. |

The [in-memory limiter](../src/lib/security/rateLimit.ts) counts 20 login attempts per client IP per five minutes. There is also an eight-attempt email limit over five minutes. A successful login clears the email counter. Registration allows ten attempts per IP over ten minutes. The counters are process-local.

## 3. Student and driver actions

The following are action arguments or form field names. Use IDs returned by the current view. A route ID identifies a corridor, a trip ID identifies a dated departure, and a booking ID identifies a passenger request.

| Action | Inputs | Result |
| --- | --- | --- |
| [`saveContact`](../src/app/profile/actions.ts) | `fullName`, `phone` | Updates the signed-in student's name and optional phone. Email and enrollment stay read-only. |
| [`reviewStudentVerification`](../src/app/actions/verification.ts) | `studentUserId`, `status` of `verified` or `rejected` | College admin reviews a pending or rejected student from the same college. |
| [`createMissedBusRequest`](../src/app/actions/missedBus.ts) | `tripId`, `pickupStopId`, `reason` of 5–500 characters | Saves a report, attempts to generate options and returns feedback. |
| [`closeMissedBusRequest`](../src/app/actions/missedBus.ts) | `requestId` | Calls `close_missed_request`. Outstanding requests can prevent closure. |
| [`createDirectBookingRequest`](../src/app/actions/bookings.ts) | `routeId`, `tripId`, `pickupStopId` | Calls `request_direct_booking` for the trip and pickup. |
| [`createBookingRequest`](../src/app/actions/bookings.ts) | `recommendationId`, `pickupStopId` | Calls `request_booking`. The emergency form sends an empty pickup because the service uses its fixed stop. |
| [`reviewBookingRequestAction`](../src/app/actions/bookingOperations.ts) | `bookingId`, `decision` of `approved` or `rejected`, `rejectionReason` | Ordinary review. A rejection needs a reason of up to 500 characters. |
| [`cancelStudentBooking`](../src/app/actions/bookingOperations.ts) | `bookingId` | Requests cancellation of the student's eligible booking. |
| [`performDriverAction`](../src/app/actions/driver.ts) | `action` and either `tripId` or `bookingId` | Trip actions are `start` and `complete`. Passenger actions are `boarded`, `completed` and `no_show`. |

## 4. Administration and notifications

Most of these mutations are in [operations.ts](../src/app/actions/operations.ts). Role checks and record-level restrictions can differ between the local adapter and SQL.

| Entry point | Contract |
| --- | --- |
| `saveOperatorChange` | A kind and form data. Supported kinds are `vehicle`, `driver`, `route`, `stop`, `trip`, `vehicleStatus` and `driverStatus`. |
| `requestPartnershipAction` and `decidePartnershipAction` | Send `sourceCollegeId` and `partnerCollegeId` to request. For decisions send `partnershipId` and `approve`, `reject`, `suspend` or `expire` as `decision`. |
| `reviewEmergencyTransportAction` | Send `approvalId`, `decision` of `approve` or `reject` and optional `notes` up to 500 characters. The decision words differ from ordinary booking review. |
| `updateTripProgressAction` | Send `tripId`, optional `stopId`, integer `progressPercent` from 0 to 100 and integer `delayMinutes` from 0 to 600. |
| `reportIncidentAction` | `incidentType` of 2–80 characters, `severity` of `low`, `medium`, `high` or `critical`, and `description` of 5–1000 characters. Trip and booking references are optional and depend on the role. |
| `updateIncidentAction` | `incidentId`, `status` of `open`, `investigating`, `resolved` or `closed`, and optional `notes`. |
| `updateAccountStatus` | `userId` and `isActive` as `true` or `false` strings. A super admin cannot change their own access. See [database limits](../supabase/README.md#coverage-and-gaps). |
| [`updateReadStatus`](../src/app/notifications/actions.ts) | An array of 1–50 notification IDs and a boolean. The action checks ownership, removes duplicates and changes only the rows that need updating. |
| [`saveService`, `savePublicStop` and `changeAvailability`](../src/app/admin/public-transport/actions.ts) | Create or edit service and stop records, or change service status. The form checks fare ordering and coordinate ranges. |

The [inbox page](../src/app/notifications/page.tsx) requests 51 records to detect older updates. Each inbox shows at most the newest 50. This display limit is separate from the 50-ID limit on a single read-status update.

## 5. Handling partial results

A report can be saved even if the recommendation query fails. Refresh the existing report before submitting another. Likewise, a change to an account or public service may succeed even if its audit entry or inbox update fails. Read the returned message and check the saved record before repeating a mutation.

Server Actions have different return shapes. Booking and driver forms use `success` and `message`. Other forms may return a field error, a string or no error. Use the matching form and action together. Pages are revalidated after changes. Refresh another user's workspace to read the latest state.

## 6. Configuration and verification

Follow the [configuration table](../README.md#configuration) and [scenario guide](SCENARIOS.md). The [browser suite](../tests/browser/transport.spec.ts) uses local mode. [Supabase CI](../tests/supabase.mjs) signs in through Auth and exercises database calls directly. Its scope is narrower than the full browser suite.
