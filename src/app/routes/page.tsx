import Link from 'next/link'

import { logout } from '@/app/actions/auth'
import { RouteList } from '@/components/routes/route-list'
import { getStudentRoutes } from '@/lib/supabase/routes'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function RoutesPage() {
  const { profile } = await requireRole(['student'])
  const { routes, error } = await getStudentRoutes()

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <Link className="text-sm font-medium uppercase tracking-wide text-slate-500" href="/dashboard">
              RouteBridge
            </Link>
            <h1 className="mt-2 text-2xl font-semibold text-slate-900">Available routes</h1>
            <p className="mt-2 text-sm text-slate-600">Routes verified for {profile.full_name}&apos;s college.</p>
          </div>
          <form action={logout}>
            <button className="border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700" type="submit">
              Log out
            </button>
          </form>
        </header>

        <section className="mt-8">
          {error ? (
            <p className="border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">{error}</p>
          ) : (
            <RouteList routes={routes} />
          )}
        </section>
      </div>
    </main>
  )
}
