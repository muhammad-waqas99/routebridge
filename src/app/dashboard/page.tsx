import Link from 'next/link'

import { logout } from '@/app/actions/auth'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function DashboardPage() {
  const { profile } = await requireRole(['student'])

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
              <dd className="mt-1 text-base text-slate-900">{profile.full_name}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Email</dt>
              <dd className="mt-1 text-base text-slate-900">{profile.email}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Role</dt>
              <dd className="mt-1 text-base capitalize text-slate-900">
                {profile.role.replaceAll('_', ' ')}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Account status</dt>
              <dd className="mt-1 text-base text-slate-900">{profile.is_active ? 'Active' : 'Inactive'}</dd>
            </div>
          </dl>
        </section>

        <section className="mt-6 border border-slate-200 bg-white p-6">
          <p className="text-sm font-medium text-slate-500">Next workflow</p>
          <h2 className="mt-2 text-xl font-semibold text-slate-900">Find an approved transport route</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Browse active routes for your verified college, review scheduled stops and check today&apos;s seat availability.
          </p>
          <div className="mt-5 flex flex-wrap gap-4">
            <Link className="inline-block bg-slate-900 px-4 py-3 text-sm font-medium text-white" href="/routes">
              Search available routes
            </Link>
            <Link className="inline-block border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700" href="/missed-bus">
              Missed my bus
            </Link>
            <Link className="inline-block border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700" href="/">
              Return to home
            </Link>
          </div>
        </section>
      </div>
    </main>
  )
}
