import { reviewStudentVerification } from '@/app/actions/verification'
import { BookingRequestPanel } from '@/components/bookings/booking-request-panel'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { AppShell } from '@/components/layout/app-shell'
import { NotificationList } from '@/components/notifications/notification-list'
import { decidePartnershipAction, requestPartnershipAction, reviewEmergencyTransportAction, updateIncidentAction } from '@/app/actions/operations'
import { getBookingRequests } from '@/lib/supabase/bookings'
import { getAnalytics, getIncidents, getNotifications } from '@/lib/supabase/operations'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function CollegeAdminPage() {
  const { user, profile } = await requireRole(['college_admin'])
  const supabase = await createClient()
  const [{ data: students }, { requests, error: bookingError }, { data: account }, { data: colleges }, { data: partnerships }, { data: approvals }, incidentsResult, notificationsResult, analyticsResult] = await Promise.all([
    supabase
    .from('students')
    .select('user_id, student_number, verification_status, users(full_name, email), colleges(name)')
    .in('verification_status', ['pending', 'rejected'])
    .order('created_at', { ascending: true }),
    getBookingRequests(supabase),
    supabase.from('users').select('college_id').eq('id', user.id).maybeSingle(),
    supabase.from('colleges').select('id, name').eq('verification_status', 'verified').order('name'),
    supabase.from('college_partnerships').select('id, source_college_id, partner_college_id, status, requested_at').order('requested_at', { ascending: false }),
    supabase.from('approvals').select('id, entity_id, entity_type, status, notes, requested_at').eq('entity_type', 'emergency_transport').eq('status', 'pending').order('requested_at'),
    getIncidents(supabase),
    getNotifications(supabase),
    getAnalytics(supabase),
  ])

  return (
    <AppShell profile={profile} activePath="/admin/college" title="College admin dashboard" description="Review student verification, booking requests, routes, partnerships and incidents.">
        <section className="mt-6 border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-semibold text-slate-900">Student verification</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Approve verified students or reject records that need correction.
          </p>
          <div className="mt-6 space-y-4">
            {students?.length ? (
              students.map((student) => {
                const studentUser = Array.isArray(student.users) ? student.users[0] : student.users
                const college = Array.isArray(student.colleges) ? student.colleges[0] : student.colleges

                return (
                  <article className="border border-slate-200 p-4" key={student.user_id}>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <h3 className="font-medium text-slate-900">{studentUser?.full_name ?? 'Student'}</h3>
                        <p className="mt-1 text-sm text-slate-600">{studentUser?.email ?? 'No email available'}</p>
                        <p className="mt-1 text-sm text-slate-600">
                          {college?.name ?? 'College'} · {student.student_number}
                        </p>
                        <p className="mt-2 text-xs uppercase tracking-wide text-slate-500">
                          Status: {student.verification_status}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <form action={reviewStudentVerification}>
                          <input name="studentUserId" type="hidden" value={student.user_id} />
                          <input name="status" type="hidden" value="verified" />
                          <button className="bg-slate-900 px-3 py-2 text-sm font-medium text-white" type="submit">
                            Approve
                          </button>
                        </form>
                        <form action={reviewStudentVerification}>
                          <input name="studentUserId" type="hidden" value={student.user_id} />
                          <input name="status" type="hidden" value="rejected" />
                          <button className="border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700" type="submit">
                            Reject
                          </button>
                        </form>
                      </div>
                    </div>
                  </article>
                )
              })
            ) : (
              <p className="border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                No pending student verification requests.
              </p>
            )}
          </div>
        </section>

        {analyticsResult.analytics ? <section className="mt-6 grid gap-3 sm:grid-cols-4">{Object.entries(analyticsResult.analytics).slice(0, 4).map(([label, value]) => <div className="border border-slate-200 bg-white p-4" key={label}><p className="text-xs uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></div>)}</section> : null}

        <section className="mt-6 grid gap-6 lg:grid-cols-2">
          <form action={requestPartnershipAction} className="border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-semibold text-slate-900">Request college partnership</h2>
            <input name="sourceCollegeId" type="hidden" value={account?.college_id ?? ''} />
            <select className="mt-4 w-full border border-slate-300 px-3 py-2 text-sm" name="partnerCollegeId" required><option value="">Select partner college</option>{(colleges ?? []).filter((college) => college.id !== account?.college_id).map((college) => <option key={college.id} value={college.id}>{college.name}</option>)}</select>
            <button className="mt-4 bg-slate-900 px-3 py-2 text-sm font-medium text-white" type="submit">Request partnership</button>
          </form>
          <div className="border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold text-slate-900">Partnerships</h2>{(partnerships ?? []).map((partnership) => <article className="mt-3 border border-slate-200 p-3 text-sm" key={partnership.id}><p>{partnership.source_college_id} → {partnership.partner_college_id} · {partnership.status}</p>{['requested', 'active', 'suspended'].includes(partnership.status) ? <form action={decidePartnershipAction} className="mt-2 flex gap-2"><input name="partnershipId" type="hidden" value={partnership.id} /><select className="border border-slate-300 px-2 py-1" defaultValue="active" name="decision"><option value="approve">Approve</option><option value="reject">Reject</option><option value="suspend">Suspend</option></select><button className="underline" type="submit">Update</button></form> : null}</article>)}</div>
        </section>

        <section className="mt-6 border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-semibold text-slate-900">Emergency transport approvals</h2>
          {(approvals ?? []).length ? (approvals ?? []).map((approval) => <article className="mt-3 border border-slate-200 p-3" key={approval.id}><p className="text-sm">Request {approval.entity_id} · {approval.status}</p><form action={reviewEmergencyTransportAction} className="mt-3 flex gap-2"><input name="approvalId" type="hidden" value={approval.id} /><input className="border border-slate-300 px-2 py-1 text-sm" name="notes" placeholder="Decision notes" /><button className="bg-slate-900 px-3 py-1 text-sm text-white" name="decision" type="submit" value="approve">Approve</button><button className="border border-red-200 px-3 py-1 text-sm text-red-700" name="decision" type="submit" value="reject">Reject</button></form></article>) : <p className="mt-3 text-sm text-slate-600">No emergency transport approvals are pending.</p>}
        </section>

        <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold text-slate-900">Incidents</h2>{incidentsResult.incidents.map((incident) => <article className="mt-3 border border-slate-200 p-3 text-sm" key={incident.id}><p>{incident.incidentType} · {incident.severity} · {incident.status}</p><p className="mt-1 text-slate-600">{incident.description}</p><form action={updateIncidentAction} className="mt-2 flex gap-2"><input name="incidentId" type="hidden" value={incident.id} /><input name="notes" placeholder="Action note" /><select className="border border-slate-300 px-2 py-1" defaultValue={incident.status} name="status"><option value="investigating">Investigating</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select><button className="underline" type="submit">Update</button></form></article>)}<IncidentReportForm /></section>

        {bookingError ? (
          <p className="mt-6 border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">Booking requests could not be loaded.</p>
        ) : (
          <BookingRequestPanel requests={requests} />
        )}

        <NotificationList notifications={notificationsResult.notifications} />
    </AppShell>
  )
}
