import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { RouteList } from '@/components/routes/route-list'
import { getStudentRoutes } from '@/lib/supabase/routes'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function RoutesPage() {
  await connection()
  const { profile } = await requireRole(['student'])
  const { routes, error } = await getStudentRoutes()

  return (
    <AppShell profile={profile} activePath="/routes" title="Find a route" description={`Approved routes verified for ${profile.full_name}'s college.`}>
        <section>
          {error ? (
            <p className="border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">{error}</p>
          ) : (
            <RouteList routes={routes} />
          )}
        </section>
    </AppShell>
  )
}
