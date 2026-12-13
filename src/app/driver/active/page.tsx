import Link from 'next/link'
import { connection } from 'next/server'

import { DriverActionForm } from '@/components/driver/driver-action-form'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { AppShell } from '@/components/layout/app-shell'
import { RouteMapLoader } from '@/components/maps/route-map-loader'
import { getDriverTrips } from '@/lib/supabase/bookings'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDate, formatTime } from '@/lib/formatters'

export const instant = false

export default async function ActiveDriverTripPage({
  searchParams,
}: {
  searchParams: Promise<{ tripId?: string }>
}) {
  await connection()
  const { profile } = await requireRole(['driver'])
  const { tripId } = await searchParams
  const supabase = await createClient()
  const { trips, error } = await getDriverTrips(supabase)
  const trip =
    (tripId ? trips.find((item) => item.tripId === tripId) : undefined) ??
    trips.find((item) => item.status === 'in_progress' || item.status === 'boarding') ??
    trips[0]
  const { data: tripRecord } = trip ? await supabase.from('trips').select('route_id').eq('id', trip.tripId).maybeSingle() : { data: null }
  const [{ data: routeRecord }, { data: stopRecords }] = tripRecord?.route_id
    ? await Promise.all([
        supabase.from('routes').select('geometry').eq('id', tripRecord.route_id).maybeSingle(),
        supabase.from('stops').select('id, name, sequence_number, latitude, longitude, scheduled_arrival_time').eq('route_id', tripRecord.route_id).order('sequence_number'),
      ])
    : [{ data: null }, { data: [] }]
  const mapStops = (stopRecords ?? []).map((stop) => ({
    id: stop.id,
    name: stop.name,
    sequenceNumber: stop.sequence_number,
    latitude: stop.latitude,
    longitude: stop.longitude,
    scheduledArrivalTime: stop.scheduled_arrival_time,
  }))

  return (
    <AppShell profile={profile} activePath="/driver/active" title="Active trip" description="Follow the scheduled stops and update the trip state safely.">
      {trips.length > 1 ? (
        <div className="actions">
          {trips.map((item) => (
            <Link
              className={`btn btn-small ${item.tripId === trip?.tripId ? 'btn-primary' : 'btn-secondary'}`}
              href={`/driver/active?tripId=${item.tripId}`}
              key={item.tripId}
            >
              {item.routeName} · {formatTime(item.departureTime)}
            </Link>
          ))}
        </div>
      ) : null}

      {error ? (
        <div className="notice warning">The active trip could not be loaded.</div>
      ) : trip ? (
        <div className="grid split">
          <div className="grid">
            <section className="panel panel-pad">
              <div className="panel-head">
                <div>
                  <h2 className="panel-title">{trip.routeName}</h2>
                  <p className="panel-sub">{trip.vehicleName} · {trip.registrationNumber}</p>
                </div>
                <span className="badge success">{trip.status.replaceAll('_', ' ')}</span>
              </div>
              <div className="route-meta">
                <span className="meta-pill">{trip.originName} → {trip.destinationName}</span>
                <span className="meta-pill">{formatDate(trip.serviceDate)}</span>
                <span className="meta-pill">Departure {formatTime(trip.departureTime)}</span>
              </div>
              <div className="actions action-row-spaced">
                {trip.status === 'scheduled' ? (
                  <DriverActionForm action="start" tripId={trip.tripId} label="Start trip" />
                ) : null}
                {trip.status === 'in_progress' || trip.status === 'boarding' ? (
                  <DriverActionForm action="complete" tripId={trip.tripId} label="Complete trip" variant="light" />
                ) : null}
                <Link className="btn btn-secondary btn-small" href={`/driver/manifest?tripId=${trip.tripId}`}>
                  Open passenger manifest
                </Link>
              </div>
            </section>
            <section className="panel panel-pad">
              <div className="panel-head">
                <div>
                  <h2 className="panel-title">Trip map</h2>
                  <p className="panel-sub">Stops and route geometry are shown for the scheduled service.</p>
                </div>
              </div>
              {mapStops.length && routeRecord?.geometry ? (
                <RouteMapLoader stops={mapStops} geometry={routeRecord.geometry} />
              ) : (
                <div className="rb-map-loading">Route geometry is not available for this assigned trip.</div>
              )}
            </section>
          </div>
          <section className="panel panel-pad">
            <h2 className="panel-title">Trip controls</h2>
            <p className="panel-sub">Passenger boarding is managed from the manifest.</p>
            <div className="notice success notice-spaced">Driver location sharing applies only while a trip is active. Use the scheduled stop sequence for updates.</div>
            <IncidentReportForm tripId={trip.tripId} />
          </section>
        </div>
      ) : (
        <div className="panel empty">
          <div className="empty-mark">◷</div>
          <h3>No active trip</h3>
          <p>Your operator has not assigned a trip for today.</p>
        </div>
      )}
    </AppShell>
  )
}
