import { connection } from 'next/server'

import { BookingRequestPanel } from '@/components/bookings/booking-request-panel'
import { AppShell } from '@/components/layout/app-shell'
import { getBookingRequests } from '@/lib/supabase/bookings'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function BookingRequestsPage() {
  await connection()
  const { profile } = await requireRole(['college_admin', 'operator'])
  const { requests, error } = await getBookingRequests(await createClient())
  return <AppShell profile={profile} activePath="/admin/requests" title="Booking requests" description="Review eligibility, route details and available capacity before deciding.">{error ? <div className="notice warning">Booking requests could not be loaded right now.</div> : <BookingRequestPanel requests={requests} />}</AppShell>
}
