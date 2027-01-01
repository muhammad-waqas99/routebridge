import { connection } from 'next/server'
import { AppShell } from '@/components/layout/app-shell'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { getServiceClock } from '@/lib/serviceClock'
import { getCollegeRoutes } from '../../operator/routes/managed-routes'
import { RouteBoard } from '../../operator/routes/route-board'
import '../../student-shell.css'
import '../../dashboard/dashboard.css'
import '../../driver/driver.css'
import '../../routes/finder.css'
import '../../operator/operator.css'
import '../../operator/routes/routes.css'

export const instant = false

export default async function CollegeRoutesPage() {
  await connection()
  const { user, profile } = await requireRole(['college_admin'])
  const db = await createClient()
  const clock = getServiceClock()
  const { data: account, error } = await db.from('users').select('college_id').eq('id', user.id).maybeSingle()
  const data = account?.college_id ? await getCollegeRoutes(db, account.college_id, clock) : null

  return (
    <AppShell profile={profile} activePath="/admin/routes" title="College routes">
      <div className="student-hub driver-hub op-hub route-finder managed-routes">
        {data ? <RouteBoard college {...data} clock={clock} /> : (
          <header className="hub-heading">
            <h1>College routes</h1>
            <p role="alert">{error || account?.college_id ? 'Unable to load routes. Reload to try again.' : 'No college linked.'}</p>
          </header>
        )}
      </div>
    </AppShell>
  )
}
