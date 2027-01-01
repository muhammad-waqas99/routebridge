import { connection } from 'next/server'
import { AppShell } from '@/components/layout/app-shell'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { getServiceClock } from '@/lib/serviceClock'
import { getManagedRoutes } from './managed-routes'
import { RouteBoard } from './route-board'
import '../../student-shell.css'
import '../../dashboard/dashboard.css'
import '../../driver/driver.css'
import '../../routes/finder.css'
import '../operator.css'
import './routes.css'

export const instant = false

export default async function OperatorRoutesPage() {
  await connection()
  const { user, profile } = await requireRole(['operator'])
  const db = await createClient()
  const clock = getServiceClock()
  const { data: operator, error } = await db.from('operators').select('id')
    .eq('owner_user_id', user.id).order('created_at').limit(1).maybeSingle()
  const data = operator ? await getManagedRoutes(db, operator.id, clock) : null

  return (
    <AppShell profile={profile} activePath="/operator/routes" title="Managed routes">
      <div className="student-hub driver-hub op-hub route-finder managed-routes">
        {data ? <RouteBoard {...data} clock={clock} /> : (
          <header className="hub-heading">
            <h1>Managed routes</h1>
            <p role="alert">{error || operator ? 'Unable to load routes. Reload to try again.' : 'No operator account linked.'}</p>
          </header>
        )}
      </div>
    </AppShell>
  )
}
