# Demo scenarios

[Setup and accounts](../README.md#getting-started) · [Decision rules](OPTIMIZATION_AND_VALIDATION.md) · [Browser tests](../tests/browser/transport.spec.ts)

## Prepare the demo

Use a disposable local checkout, `ROUTEBRIDGE_DATA_MODE=local` and `ROUTEBRIDGE_DEMO_TIME=07:15`. Restart after changing the environment. The workspace should show a demo time of 07:15 PKT.

Use **Super admin → Reset local demo data → Confirm reset** before an independent journey. This replaces all records in that copy. Do not reset between steps of the same journey. Sign in again after a reset. Use separate browser profiles for a student, reviewer, driver and parent, or sign out between roles. Refresh after someone else saves a change.

Account names below are the part before `@routebridge.demo`. The default local reset password is `12345678`. The [role picker](../README.md#local-demo-accounts) covers eight accounts. For the second driver, type `driver.demo2@routebridge.demo` and the reset password manually.

## 1. Miss a shuttle

1. Sign in as `student.one`. Open **Missed my bus**.
2. Choose **Eastfield Partner Connector**, departing at 07:10. Select **Eastfield Main Gate**.
3. Enter “Traffic delayed the connection.” and choose **Submit missed-bus request**.
4. Open **Recommended alternatives**. Select **Public transit** and inspect **Service and safety**. Return to **All**.

**Expected result.** The report is matching. There are six cards, comprising two ordinary shuttles, one emergency shuttle, two public services and one help option. The public cards show service information without a seat request. [Check the exact order](OPTIMIZATION_AND_VALIDATION.md#3-worked-example).

## 2. Approve an ordinary request

Continue scenario 1. Request **Northbridge Express Corridor** at **Civic Center Stop**.

| Role | Action | Expected result |
| --- | --- | --- |
| `student.one` | Select **Request this seat**. Open My bookings. | A pending booking appears. |
| `admin.northbridge` | Open Booking requests. Choose **Approve and reserve seat**, then **Confirm approval**. | The request leaves the pending queue. |
| `student.one` | Refresh the dashboard and bookings. | The alternative is arranged and the booking is approved. |
| `driver.one` | Select Northbridge Express Corridor on the driver dashboard. Open the passenger list. | Aarav Khan appears on the assigned trip. |
| `parent.one` | Open Journey details. | The linked student's trip is visible. |

For a separate direct booking, open **Find routes → Route details**. Select a later departure today and a pickup before the terminal stop. The [form](../src/components/bookings/direct-booking-form.tsx) shows **Request shuttle seat** or, when availability is zero, **Join waitlist**. This path needs no missed-bus report. The missed-bus search excludes full shuttles when it ranks alternatives.

## 3. Record a journey

Continue scenario 2. As `driver.one`, select the 08:00 Express on the dashboard. Choose **Start trip and boarding**, then **Open trip map**. Preview a stop, choose **Use this stop**, set a progress percentage, add five minutes of delay and choose **Update progress**. Refresh and verify the saved stop and delay.

Open the manifest, inspect the passenger and cancel a no-show confirmation. The passenger should still be eligible to board. Record boarding, then drop-off. Review the updated booking and the parent's trip activity. The passenger outcome and trip completion are separate actions.

## 4. Request emergency transport

Reset, repeat scenario 1 and choose **Request admin approval** on **Northbridge Emergency Shuttle**. The pickup is **Civic Center Stop**. There is no pickup selector for this card.

Sign in as `admin.northbridge`. Open the emergency review from the college dashboard or the relevant notification. Check the student and pickup, enter a note and approve. As `driver.one`, inspect the 08:25 shuttle. Expect one approved booking for the passenger on that trip. The original 07:10 vehicle should not be used for this approval.

## 5. Reject, cancel and try again

Start the rejection and cancellation checks separately. Reset the disposable demo and repeat scenario 1 before each check.

- **Reject.** Request a regular alternative. As a reviewer, choose **Reject request**, provide a reason and confirm. As the student, review the decision and close the active report when no review is pending. A new report can then be submitted.
- **Cancel.** Submit a regular request and cancel it from My bookings while it is eligible. Confirm the status and revisit the request queue.
- **Last seat.** Run the [local concurrency test](../tests/seats.test.mjs). After the successful booking is cancelled, the waiting student still needs approval. The [SQL test](../tests/postgres.mjs) checks this with independent database connections.

## 6. Use a partner route

From a new scenario 1 report, choose **Eastfield Campus Link**. Have `admin.northbridge` approve it. Sign in as `driver.demo2`, select the Eastfield trip and start boarding. Record the passenger as a no-show. My bookings should show that outcome in history.

After a separate reset, open **Partnership** as `admin.eastfield`. Choose **Suspend partnership → Confirm suspension** for Northbridge College. Repeat the search in scenario 1 without resetting again. Expect five cards. **Eastfield Campus Link** drops out, while the Express, emergency shuttle, two public services and college help remain. Reset to restore the agreement.

## 7. Verify enrollment and account access

Register a new Northbridge student using an unused email and student number. The student should see verification pending. As `admin.northbridge`, open Student verification, find the record and verify it. Refresh the student's workspace. As `super.admin`, find the account in the directory, deactivate it and check the related audit event. Reopening the dashboard should lead to the inactive account screen. This account-management walkthrough uses local mode.

## 8. Check the other workspaces

| Account | Try | What to verify |
| --- | --- | --- |
| `operator.one` | Filter departures and route stops, open a vehicle and review incidents. | The selected trip and vehicle details match the list. |
| `driver.one` | Report an assigned trip issue. Have an operator update its status. | The driver can follow the notification and review the outcome without editing the case status. |
| `public.transport` | Edit a service or stop, inspect the inbox, then open Public information. | Published services show their stops. Deactivated services disappear from the active list. |
| `parent.one` | Search for Recent alerts using Ctrl+K, navigate to Trip activity, then use Back. | The active sidebar or mobile menu entry follows the section. |
| `student.one` | Edit the profile name and optional phone, then reload. | Saved details persist. Enrollment fields remain read-only. |

## 9. Check layout and fallback behavior

Try the phone, tablet and desktop layouts. Switch between Light, Dark and System. On a phone, check focus in the navigation drawer and close it with Escape. In Active trip, change stops while the map loads. Confirm that the last preview opens without overwriting the saved stop. If street tiles fail, use the stop list and route overlay. The [automated browser tests](../tests/browser/transport.spec.ts) deliberately block tiles in selected cases.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| No upcoming service | Confirm the demo time, service date, chosen account and whether earlier tests already completed a trip. |
| The form shows an existing report | Resolve or close the pending request before trying another. A pending emergency review blocks closure. |
| No quick login | Check data mode and the custom password setting. A password change applies on reset. |
| Wrong driver or empty manifest | Check the exact departure, assigned driver and approval state. Eastfield Campus Link uses `driver.demo2`. |
| Browser tests show stale content | Rebuild the standalone application, then rerun the browser suite. |

These are walkthroughs of existing actions. The project has no scenario configuration file or scenario execution API.
