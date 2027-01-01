import { connection } from 'next/server'
import { AppShell } from '@/components/layout/app-shell'
import { getServiceClock } from '@/lib/serviceClock'
import { getRolePath, requireRole, userRoles } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { ServiceBoard } from './service-board'
import { getPublicServices } from './services'

export const instant = false

export default async function PublicTransportPage({ searchParams }: PageProps<'/public-transport'>) {
  await connection()
  const { profile } = await requireRole(userRoles)
  const db = await createClient()
  const { routeId } = await searchParams
  const selected = typeof routeId === 'string' ? routeId : ''
  return (
    <AppShell profile={profile} activePath="/public-transport" title="Public information">
      <ServiceBoard key={selected} initial={selected} routes={await getPublicServices(db, true)}
        clock={getServiceClock()} workspacePath={getRolePath(profile.role)} />
    </AppShell>
  )
}
