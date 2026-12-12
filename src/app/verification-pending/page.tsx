import Link from 'next/link'

import { logout } from '@/app/actions/auth'
import { requireCurrentUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'

export const instant = false

export default async function VerificationPendingPage() {
  const user = await requireCurrentUser()
  const supabase = await createClient()
  const { data: student } = await supabase
    .from('students')
    .select('student_number, verification_status, college_id')
    .eq('user_id', user.id)
    .maybeSingle()

  let collegeName = 'Your college'

  if (student?.college_id) {
    const { data: college } = await supabase
      .from('colleges')
      .select('name')
      .eq('id', student.college_id)
      .maybeSingle()

    collegeName = college?.name ?? collegeName
  }

  const isRejected = student?.verification_status === 'rejected'

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
      <section className="w-full max-w-lg border border-slate-200 bg-white p-8">
        <p className="text-sm font-medium uppercase tracking-wide text-slate-500">RouteBridge</p>
        <h1 className="mt-3 text-2xl font-semibold text-slate-900">
          {isRejected ? 'Verification needs attention' : 'Verification pending'}
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {isRejected
            ? 'Your college could not verify these student details. Contact your college admin for the next step.'
            : `${collegeName} must verify your student information before you can access routes and request a seat.`}
        </p>
        <dl className="mt-6 border-t border-slate-200 pt-5">
          <div className="flex justify-between gap-4 py-2 text-sm">
            <dt className="text-slate-500">Account email</dt>
            <dd className="text-right text-slate-900">{user.email}</dd>
          </div>
          <div className="flex justify-between gap-4 py-2 text-sm">
            <dt className="text-slate-500">Student number</dt>
            <dd className="text-right text-slate-900">{student?.student_number ?? 'Not available'}</dd>
          </div>
          <div className="flex justify-between gap-4 py-2 text-sm">
            <dt className="text-slate-500">Status</dt>
            <dd className="text-right capitalize text-slate-900">
              {student?.verification_status ?? 'pending'}
            </dd>
          </div>
        </dl>
        <div className="mt-6 flex flex-wrap gap-4">
          <form action={logout}>
            <button className="bg-slate-900 px-4 py-2.5 text-sm font-medium text-white" type="submit">
              Log out
            </button>
          </form>
          <Link className="px-4 py-2.5 text-sm font-medium text-slate-900 underline" href="/">
            Return home
          </Link>
        </div>
      </section>
    </main>
  )
}
