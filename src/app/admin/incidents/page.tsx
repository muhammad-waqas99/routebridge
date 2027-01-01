import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { getDriverTrips } from '@/lib/supabase/bookings'
import { getIncidents } from '@/lib/supabase/operations'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { isLocalDataMode } from '@/lib/dataMode'
import { getServiceClock } from '@/lib/serviceClock'
import { getNetworkServices, getTodayServices } from '../../operator/services'
import { IncidentBoard } from './incident-board'

export const instant = false

export default async function IncidentsPage({ searchParams }: PageProps<'/admin/incidents'>) {
  await connection()
  const { profile } = await requireRole([
    'operator',
    'driver',
    'college_admin',
    'partner_admin',
    'super_admin',
  ])
  const db = await createClient()
  const { incidents, error } = await getIncidents(db)
  const partner = profile.role === 'partner_admin'
  const system = profile.role === 'super_admin'
  const driver = profile.role === 'driver'
  const clock = getServiceClock()
  const { incidentId, group, compose } = await searchParams
  const selected = typeof incidentId === 'string' ? incidentId : ''
  const canReport = !partner || isLocalDataMode()
  async function servicesForRole() {
    if (!canReport) return null
    if (system) return getNetworkServices(db, clock.date)
    if (!driver) return getTodayServices(db, profile.id, clock.date, profile.role !== 'operator')
    const result = await getDriverTrips(db)
    if (result.error) return null
    return result.trips.filter((trip) => trip.serviceDate === clock.date).map((trip) => ({
      id: trip.tripId, name: trip.routeName, time: trip.departureTime,
    }))
  }
  return (
    <AppShell profile={profile} activePath="/admin/incidents" title="Transport incidents">
      <IncidentBoard partner={partner} driver={driver} canReport={canReport} system={system} compose={system && compose === '1'}
        ongoingOnly={system && group === 'ongoing'} key={JSON.stringify([selected, group, compose])} selected={selected}
        items={incidents} clock={clock} services={await servicesForRole()} failed={Boolean(error)} />
    </AppShell>
  )
}
