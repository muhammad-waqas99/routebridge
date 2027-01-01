import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'

import { logout } from '@/app/actions/auth'
import { requireCurrentUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import { Brand } from '@/components/layout/brand'
import { ThemeControl } from '@/components/layout/theme-control'

export const instant = false

export default async function VerificationPendingPage() {
  await connection()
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

  if (student?.verification_status === 'verified') redirect('/dashboard')
  const isRejected = student?.verification_status === 'rejected'

  return (
    <main className="auth-wrap access-check"><section className="auth-aside"><Brand /><div><div className="eyebrow">STUDENT VERIFICATION</div><h1>Your access is waiting on your college.</h1><p>Once your student information is reviewed, approved routes and booking requests will become available.</p></div></section><section className="auth-content"><div className="auth-theme"><ThemeControl /></div><div className="auth-card">
        <h2>
          {isRejected ? 'Verification needs attention' : 'Verification pending'}
        </h2>
        <p className="panel-sub">
          {isRejected
            ? 'Your college could not verify these student details. Contact your college admin for the next step.'
            : `${collegeName} must verify your student information before you can access routes and request a seat.`}
        </p>
        <dl className="divider-form">
          <div className="keyval">
            <dt>Account email</dt>
            <dd>{user.email}</dd>
          </div>
          <div className="keyval">
            <dt>Student number</dt>
            <dd>{student?.student_number ?? 'Not available'}</dd>
          </div>
          <div className="keyval">
            <dt>Status</dt>
            <dd className="capitalize">
              {student?.verification_status ?? 'pending'}
            </dd>
          </div>
        </dl>
        <div className="actions">
          <Link className="btn btn-secondary" prefetch={false} href="/dashboard">Check approval status</Link>
          <form action={logout}>
            <button className="btn btn-primary" type="submit">
              Log out
            </button>
          </form>
          <Link className="btn btn-secondary" href="/">
            Return home
          </Link>
        </div>
      </div></section>
    </main>
  )
}
