import Link from 'next/link'
import { redirect } from 'next/navigation'

import { logout } from '@/app/actions/auth'
import { requireCurrentUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'

export const instant = false

export default async function DashboardPage() {
  const user = await requireCurrentUser()
  const supabase = await createClient()
  const { data: profile } = await supabase
    .from('users')
    .select('full_name, email, role, is_active')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.role === 'student') {
    const { data: student } = await supabase
      .from('students')
      .select('verification_status')
      .eq('user_id', user.id)
      .maybeSingle()

    if (student?.verification_status !== 'verified') {
      redirect('/verification-pending')
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-slate-500">RouteBridge</p>
            <h1 className="mt-2 text-2xl font-semibold text-slate-900">Student dashboard</h1>
          </div>
          <form action={logout}>
            <button className="border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700" type="submit">
              Log out
            </button>
          </form>
        </header>

        <section className="mt-8 border border-slate-200 bg-white p-6">
          <p className="text-sm font-medium text-slate-500">Signed-in account</p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Name</dt>
              <dd className="mt-1 text-base text-slate-900">{profile?.full_name ?? user.email}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Email</dt>
              <dd className="mt-1 text-base text-slate-900">{profile?.email ?? user.email}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Role</dt>
              <dd className="mt-1 text-base capitalize text-slate-900">
                {profile?.role?.replaceAll('_', ' ') ?? 'Authenticated user'}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Account status</dt>
              <dd className="mt-1 text-base text-slate-900">{profile?.is_active === false ? 'Inactive' : 'Active'}</dd>
            </div>
          </dl>
        </section>

        <section className="mt-6 border border-slate-200 bg-white p-6">
          <p className="text-sm font-medium text-slate-500">Next workflow</p>
          <h2 className="mt-2 text-xl font-semibold text-slate-900">Route search will be added next</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            This protected page confirms that authentication and the current account session are working. Route and trip data will be connected in the next approved task.
          </p>
          <Link className="mt-5 inline-block text-sm font-medium text-slate-900 underline" href="/">
            Return to home
          </Link>
        </section>
      </div>
    </main>
  )
}
