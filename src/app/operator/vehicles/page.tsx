import { connection } from 'next/server'
import { AppShell } from '@/components/layout/app-shell'
import { getServiceClock } from '@/lib/serviceClock'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { getFleet } from '../fleet'
import { OperatorWorkspace } from '../workspace'
import { VehicleBoard } from './vehicle-board'

export const instant = false

export default async function OperatorVehiclesPage() {
  await connection()
  const { user, profile } = await requireRole(['operator'])
  const db = await createClient()
  const clock = getServiceClock()
  const { data: operator, error } = await db.from('operators').select('id')
    .eq('owner_user_id', user.id).order('created_at').limit(1).maybeSingle()
  const data = operator ? await getFleet(db, operator.id) : null

  return (
    <AppShell profile={profile} activePath="/operator/vehicles" title="Vehicles and drivers">
      {data ? <VehicleBoard {...data} clock={clock} /> : (
        <OperatorWorkspace title="Vehicles and drivers" clock={clock}>
          <p role="alert">{error ? 'Unable to load your fleet. Refresh to retry.' : 'No operator account linked.'}</p>
        </OperatorWorkspace>
      )}
    </AppShell>
  )
}
