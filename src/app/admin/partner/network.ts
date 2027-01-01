import type { SupabaseClient } from '@supabase/supabase-js'
import { relation } from '@/lib/supabase/operations'
import { getAgreements, type Agreement } from '../college/records'

export async function getPartnerAgreements(db: SupabaseClient, userId: string) {
  const { data } = await db.from('users').select('college_id').eq('id', userId).maybeSingle()
  if (!data?.college_id) return null
  const agreements = await getAgreements(db, data.college_id)
  return agreements && { ...agreements, partners: [] }
}

export function sharedWith(route: { id: string; status: string }, agreements: Agreement[]) {
  if (route.status !== 'active') return []
  return agreements.filter((row) => row.direction === 'Incoming' && row.status === 'active' &&
    (!row.allowedRoutes.length || row.allowedRoutes.includes(route.id))).map((row) => ({ id: row.id, name: row.name }))
}

export async function getPartnerSchedule(db: SupabaseClient, collegeId: string) {
  const { data, error } = await db.from('routes')
    .select('id, name, origin_name, destination_name, status, trips(id, service_date, departure_time, status, seat_capacity(total_seats, reserved_seats))')
    .eq('college_id', collegeId).order('name')
  if (error) return null
  const routes = data.map((row) => ({
    id: String(row.id), name: String(row.name), status: String(row.status),
    origin: String(row.origin_name), destination: String(row.destination_name),
  }))
  const trips = data.flatMap((row) => row.trips.map((trip) => {
    const seats = relation<{ total_seats: number; reserved_seats: number }>(trip.seat_capacity)
    return {
      id: String(trip.id), name: String(row.name), routeId: String(row.id),
      date: String(trip.service_date), time: String(trip.departure_time), status: String(trip.status),
      total: seats?.total_seats, reserved: seats?.reserved_seats,
    }
  })).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
  return { routes, trips }
}

export type PartnerSchedule = NonNullable<Awaited<ReturnType<typeof getPartnerSchedule>>>
