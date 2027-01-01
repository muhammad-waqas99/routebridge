import type { SupabaseClient } from '@supabase/supabase-js'

import { getDriverTrips } from '@/lib/supabase/bookings'
import type { NotificationItem } from '@/lib/supabase/operations'
import { uuidShape } from '@/lib/validation/uuid'

export async function getDriverUpdates(db: SupabaseClient, driverId: string, items: NotificationItem[]) {
  const reportIds = [...new Set(items.flatMap(({ data }) => {
    const id = uuidShape.safeParse(data.incidentId)
    return id.success ? [id.data] : []
  }))]
  const [assignments, reports] = await Promise.all([
    getDriverTrips(db),
    reportIds.length ? db.from('incidents').select('id, trip_id, incident_type, severity, status')
      .eq('reported_by_user_id', driverId).in('id', reportIds) : null,
  ])
  const incidents = new Map(reports?.data?.map((report) => [report.id, report]))
  const trips = new Map(assignments.trips.map((trip) => [trip.tripId, trip]))
  const updates = items.map((item) => {
    const report = typeof item.data.incidentId === 'string' ? incidents.get(item.data.incidentId) : undefined
    const id = report?.trip_id ?? item.data.tripId
    const trip = typeof id === 'string' ? trips.get(id) : undefined
    return {
      ...item,
      data: {
        ...item.data,
        assignedTripId: trip?.tripId,
        routeName: trip?.routeName ?? item.data.routeName,
        originName: trip?.originName ?? item.data.originName,
        destinationName: trip?.destinationName ?? item.data.destinationName,
        departureTime: trip?.departureTime ?? item.data.departureTime,
        vehicleName: trip?.vehicleName ?? item.data.vehicleName,
        reportType: report?.incident_type,
        reportStatus: report?.status,
        reportSeverity: report?.severity,
      },
    }
  })
  return { updates, trips: assignments.trips, partial: Boolean(assignments.error || reports?.error) }
}
