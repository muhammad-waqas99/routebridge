import type { SupabaseClient } from '@supabase/supabase-js'
import { relation } from '@/lib/supabase/operations'

export async function getTodayServices(db: SupabaseClient, userId: string, date: string, college = false) {
  const scope = college
    ? (await db.from('users').select('college_id').eq('id', userId).maybeSingle()).data?.college_id
    : (await db.from('operators').select('id').eq('owner_user_id', userId)
      .order('created_at').limit(1).maybeSingle()).data?.id
  if (!scope) return null
  const routes = await db.from('routes').select('id, name').eq(college ? 'college_id' : 'operator_id', scope)
  if (routes.error) return null
  return departures(db, date, routes.data)
}

export async function getNetworkServices(db: SupabaseClient, date: string) {
  const routes = await db.from('routes').select('id, name')
  return routes.error ? null : departures(db, date, routes.data)
}

async function departures(db: SupabaseClient, date: string, routes: { id: string; name: string }[]) {
  if (!routes.length) return []
  const names = new Map(routes.map((item) => [item.id, item.name]))
  const { data, error } = await db.from('trips')
    .select('id, route_id, departure_time, status, seat_capacity(total_seats, reserved_seats)')
    .in('route_id', [...names.keys()]).eq('service_date', date).order('departure_time')
  if (error) return null
  return data.map((row) => {
    const seats = relation<{ total_seats: number; reserved_seats: number }>(row.seat_capacity)
    return {
      id: String(row.id), name: String(names.get(row.route_id)), time: String(row.departure_time),
      status: String(row.status), total: seats?.total_seats, reserved: seats?.reserved_seats,
    }
  })
}

export type TodayServices = Awaited<ReturnType<typeof getTodayServices>>
