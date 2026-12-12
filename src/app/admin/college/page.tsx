import { reviewStudentVerification } from '@/app/actions/verification'
import { RoleDashboard } from '@/components/auth/role-dashboard'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function CollegeAdminPage() {
  await requireRole(['college_admin'])
  const supabase = await createClient()
  const { data: students } = await supabase
    .from('students')
    .select('user_id, student_number, verification_status, users(full_name, email), colleges(name)')
    .in('verification_status', ['pending', 'rejected'])
    .order('created_at', { ascending: true })

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10">
      <div className="mx-auto max-w-5xl">
        <RoleDashboard
          description="Review pending student verification, booking requests, routes, trips, partnerships and incidents."
          roleLabel="College Admin"
          title="College admin dashboard"
        />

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
      </div>
    </main>
  )
}
