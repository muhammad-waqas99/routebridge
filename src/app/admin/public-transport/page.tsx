import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import { connection } from 'next/server'
import { AppShell } from '@/components/layout/app-shell'
import { NotificationList } from '@/components/notifications/notification-list'
import { getServiceClock } from '@/lib/serviceClock'
import { getNotifications } from '@/lib/supabase/operations'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { getPublicServices } from '../../public-transport/services'
import { ServiceBoard } from '../../public-transport/service-board'

export const instant = false

export default async function PublicTransportAdminPage({ searchParams }: PageProps<'/admin/public-transport'>) {
  await connection()
  const { profile } = await requireRole(['public_transport_admin'])
  const db = await createClient()
  const [routes, updates, { routeId }] = await Promise.all([
    getPublicServices(db), getNotifications(db, 50), searchParams,
  ])
  const selected = typeof routeId === 'string' ? routeId : ''
  return (
    <AppShell profile={profile} activePath="/admin/public-transport" title="Public transport admin">
      <ServiceBoard key={selected} initial={selected} routes={routes} clock={getServiceClock()} manage>
        <section className="hub-panel op-queue hub-inbox">
          <div className="hub-row">
            <h2>Recent notifications</h2>
            <Link href="/notifications">View all <ArrowUpRight size={16} /></Link>
          </div>
          {updates.error ? <p role="alert">Notifications unavailable.</p> :
            <NotificationList notifications={updates.notifications} preview showHeader={false} />}
        </section>
      </ServiceBoard>
    </AppShell>
  )
}
