import { connection } from 'next/server'

import { DriverActionForm } from '@/components/driver/driver-action-form'
import { AppShell } from '@/components/layout/app-shell'
import { RouteMapLoader } from '@/components/maps/route-map-loader'
import { getDriverTrips } from '@/lib/supabase/bookings'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDate, formatTime } from '@/lib/formatters'

export const instant = false

export default async function ActiveDriverTripPage() {
  await connection()
  const { profile } = await requireRole(['driver'])
  const supabase = await createClient()
  const { trips, error } = await getDriverTrips(supabase)
  const trip = trips[0]
  const { data: tripRecord } = trip ? await supabase.from('trips').select('route_id').eq('id', trip.tripId).maybeSingle() : { data: null }
  const [{ data: routeRecord }, { data: stopRecords }] = tripRecord?.route_id
    ? await Promise.all([
        supabase.from('routes').select('geometry').eq('id', tripRecord.route_id).maybeSingle(),
        supabase.from('stops').select('id, name, sequence_number, latitude, longitude, scheduled_arrival_time').eq('route_id', tripRecord.route_id).order('sequence_number'),
      ])
    : [{ data: null }, { data: [] }]
  const mapStops = (stopRecords ?? []).map((stop) => ({ id: stop.id, name: stop.name, sequenceNumber: stop.sequence_number, latitude: stop.latitude, longitude: stop.longitude, scheduledArrivalTime: stop.scheduled_arrival_time }))

  return <AppShell profile={profile} activePath="/driver/active" title="Active trip" description="Follow the scheduled stops and update the trip state safely.">{error ? <div className="notice warning">The active trip could not be loaded.</div> : trip ? <div className="grid split"><div className="grid"><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">{trip.routeName}</h2><p className="panel-sub">{trip.vehicleName} · {trip.registrationNumber}</p></div><span className="badge success">{trip.status}</span></div><div className="route-meta"><span className="meta-pill">{trip.originName} → {trip.destinationName}</span><span className="meta-pill">{formatDate(trip.serviceDate)}</span><span className="meta-pill">Departure {formatTime(trip.departureTime)}</span></div><div className="actions" style={{ marginTop: 15 }}>{trip.status === 'scheduled' ? <DriverActionForm action="start" tripId={trip.tripId} label="Start trip" /> : null}{trip.status === 'in_progress' || trip.status === 'boarding' ? <DriverActionForm action="complete" tripId={trip.tripId} label="Complete trip" variant="light" /> : null}</div></section><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Trip map</h2><p className="panel-sub">Stops and route geometry are shown for the scheduled service.</p></div></div>{mapStops.length && routeRecord?.geometry ? <RouteMapLoader stops={mapStops} geometry={routeRecord.geometry} /> : <div className="rb-map-loading">Route geometry is not available for this assigned trip.</div>}</section></div><section className="panel panel-pad"><h2 className="panel-title">Trip controls</h2><p className="panel-sub">Passenger boarding is managed from the manifest.</p><div className="notice success" style={{ marginTop: 15 }}>No live GPS is displayed. Use the scheduled stop sequence for updates.</div></section></div> : <div className="panel empty"><div className="empty-mark">◷</div><h3>No active trip</h3><p>Your operator has not assigned a trip for today.</p></div>}</AppShell>
}
