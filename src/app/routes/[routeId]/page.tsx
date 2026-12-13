import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'

import { DirectBookingForm } from '@/components/bookings/direct-booking-form'
import { AppShell } from '@/components/layout/app-shell'
import { RouteMapLoader } from '@/components/maps/route-map-loader'
import { formatTime } from '@/lib/formatters'
import { getStudentRoute } from '@/lib/supabase/routes'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

function formatStatus(status: string) {
  return status.replaceAll('_', ' ')
}

export default async function RouteDetailsPage({ params }: PageProps<'/routes/[routeId]'>) {
  await connection()
  const { profile } = await requireRole(['student'])
  const { route, error } = await getStudentRoute((await params).routeId)

  if (!route) {
    notFound()
  }

  return (
    <AppShell profile={profile} activePath="/routes" title={route.name} description={`${route.originName} to ${route.destinationName}`}>
        <div className="actions"><Link className="btn btn-secondary btn-small" href="/routes">Back to routes</Link></div>
        {error ? <p className="notice warning">{error}</p> : null}

        <div className="grid split">
          <section className="panel panel-pad">
            <div className="panel-head">
              <div>
                <p className="eyebrow">Route overview</p>
                <h2 className="panel-title">{route.stops.length} scheduled stops</h2>
                <p className="panel-sub">{route.collegeName} · {route.operatorName}</p>
              </div>
              <span className="badge success">Verified route</span>
            </div>
            <div className="route-times"><div className="time">{route.nextDeparture ? formatTime(route.nextDeparture) : '—'}<small>{route.originName}</small></div><div className="time-line" /><div className="time">{route.estimatedDurationMinutes} min<small>{route.destinationName}</small></div></div>
            <div className="route-meta"><span className="meta-pill">{route.estimatedDurationMinutes} minutes</span><span className="meta-pill">{route.availableSeats === null ? 'Seat data unavailable' : `${route.availableSeats} available seats`}</span><span className="meta-pill">{route.fare === null ? 'Fare unavailable' : `Fare ${route.fare}`}</span></div>
            <div className="divider" /><h3 className="panel-title">Stops and times</h3>
            <div>
              {route.stops.map((stop) => (
                <div className="stop" key={stop.id}>
                  <span className="stop-dot" />
                  <span className="stop-name">{stop.sequenceNumber}. {stop.name}</span>
                  <span className="stop-time">{formatTime(stop.scheduledArrivalTime)}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="panel panel-pad">
            <div className="panel-head"><div><h2 className="panel-title">Route information & seat request</h2><p className="panel-sub">Service summary and approval-based seat reservation.</p></div><span className="badge info">Verified service</span></div>
            <div className="keyval"><span>College</span><b>{route.collegeName} ({route.collegeCode})</b></div>
            <div className="keyval"><span>Operator</span><b>{route.operatorName}</b></div>
            <div className="keyval"><span>Duration</span><b>{route.estimatedDurationMinutes} minutes</b></div>
            <div className="keyval"><span>Fare</span><b>{route.fare === null ? 'Not specified' : route.fare}</b></div>
            <div className="keyval"><span>Seats</span><b>{route.availableSeats === null ? 'Seat data unavailable' : `${route.availableSeats} available`}</b></div>
            <DirectBookingForm routeId={route.id} stops={route.stops} trips={route.trips} />
          </section>
        </div>

        <section className="panel panel-pad map-panel">
          <div className="panel-head"><div><h2 className="panel-title">Route map</h2><p className="panel-sub">Select a stop marker to view its scheduled arrival.</p></div><span className="badge info">OpenStreetMap</span></div>
          <div>
            <RouteMapLoader stops={route.stops} geometry={route.geometry} />
          </div>
        </section>

        <section className="panel panel-pad">
          <div className="panel-head"><div><h2 className="panel-title">Today&apos;s trips</h2><p className="panel-sub">Departure and seat availability.</p></div></div>
          <div className="grid">
            {route.trips.length ? (
              route.trips.map((trip) => (
                <article className="driver-action" key={trip.id}>
                  <div>
                    <strong>Departure {formatTime(trip.departureTime)}</strong>
                    <small>
                      {trip.vehicleName} · {trip.registrationNumber}
                    </small>
                  </div>
                  <div>
                    <span className="badge success capitalize">{formatStatus(trip.status)}</span>
                    <p className="timeline-desc">
                      {trip.availableSeats === null ? 'Seat data unavailable' : `${trip.availableSeats} seats available`}
                    </p>
                  </div>
                </article>
              ))
            ) : (
              <div className="empty"><h3>No active trip</h3><p>No active trip is scheduled today.</p></div>
            )}
          </div>
        </section>
    </AppShell>
  )
}
