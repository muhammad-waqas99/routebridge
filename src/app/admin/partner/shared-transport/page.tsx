import { connection } from 'next/server'
import { AppShell } from '@/components/layout/app-shell'
import { getServiceClock } from '@/lib/serviceClock'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { getCollegeRoutes } from '../../../operator/routes/managed-routes'
import { RouteBoard } from '../../../operator/routes/route-board'
import { getPartnerAgreements, sharedWith } from '../network'
import '../../../student-shell.css'
import '../../../dashboard/dashboard.css'
import '../../../driver/driver.css'
import '../../../routes/finder.css'
import '../../../operator/operator.css'
import '../../../operator/routes/routes.css'
import '../partner.css'

export const instant = false

export default async function SharedTransportPage({ searchParams }: PageProps<'/admin/partner/shared-transport'>) {
  await connection()
  const { user, profile } = await requireRole(['partner_admin'])
  const db = await createClient()
  const clock = getServiceClock()
  const agreements = await getPartnerAgreements(db, user.id)
  const data = agreements && await getCollegeRoutes(db, agreements.collegeId, clock)
  const { agreementId, routeId } = await searchParams
  const agreement = agreements?.records.find((row) => row.id === agreementId && row.direction === 'Incoming' && row.status === 'active')
  const access = Object.fromEntries((data?.routes ?? []).map((row) => [row.id, sharedWith(row, agreements?.records ?? [])]))
  const selected = data?.routes.find((row) => row.id === routeId)
  const partner = { access, routeId: selected?.id, agreement: agreement && { id: agreement.id, name: agreement.name } }

  return (
    <AppShell profile={profile} activePath="/admin/partner/shared-transport" title="Shared transport">
      <div className="student-hub driver-hub op-hub route-finder managed-routes">
        {(agreementId && !agreement || routeId && !selected) && <p role="status">The linked agreement or route is unavailable. Showing your college routes.</p>}
        {data ? <RouteBoard key={agreement?.id ?? selected?.id} college partner={partner} {...data} clock={clock} /> :
          <header className="hub-heading"><h1>Shared transport</h1><p role="alert">Unable to load your college routes and agreements. Refresh to retry.</p></header>}
      </div>
    </AppShell>
  )
}
