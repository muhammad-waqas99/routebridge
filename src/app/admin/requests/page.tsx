import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { getBookingRequests } from '@/lib/supabase/bookings'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { getServiceClock } from '@/lib/serviceClock'
import { getTodayServices } from '../../operator/services'
import { RequestBoard } from './request-board'

export const instant = false

export default async function BookingRequestsPage({ searchParams }: PageProps<'/admin/requests'>) {
  await connection()
  const { profile } = await requireRole(['college_admin', 'operator'])
  const db = await createClient()
  const { requests, error } = await getBookingRequests(db)
  const college = profile.role === 'college_admin'
  const clock = getServiceClock()
  const { bookingId } = await searchParams
  const selected = typeof bookingId === 'string' ? bookingId : ''
  const services = await getTodayServices(db, profile.id, clock.date, college)
  return (
    <AppShell profile={profile} activePath="/admin/requests" title="Booking requests">
      <RequestBoard key={selected} selected={selected} requests={requests} clock={clock}
        services={services} failed={Boolean(error)} college={college} />
    </AppShell>
  )
}
