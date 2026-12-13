import Link from 'next/link'
import { connection } from 'next/server'

import { DriverActionForm } from '@/components/driver/driver-action-form'
import { AppShell } from '@/components/layout/app-shell'
import { formatDate, formatTime } from '@/lib/formatters'
import { getDriverManifest, getDriverTrips } from '@/lib/supabase/bookings'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function DriverManifestPage({
  searchParams,
}: {
  searchParams: Promise<{ tripId?: string }>
}) {
  await connection()
  const { profile } = await requireRole(['driver'])
  const { tripId } = await searchParams
  const supabase = await createClient()
  const { trips } = await getDriverTrips(supabase)
  const trip =
    (tripId ? trips.find((item) => item.tripId === tripId) : undefined) ??
    trips.find((item) => item.status === 'in_progress' || item.status === 'boarding') ??
    trips[0]
  const { manifest, error } = trip ? await getDriverManifest(supabase, trip.tripId) : { manifest: [], error: null }

  return (
    <AppShell profile={profile} activePath="/driver/manifest" title="Passenger manifest" description="Confirm approved passengers at the correct pickup stop.">
      {trips.length > 1 ? (
        <div className="actions">
          {trips.map((item) => (
            <Link
              className={`btn btn-small ${item.tripId === trip?.tripId ? 'btn-primary' : 'btn-secondary'}`}
              href={`/driver/manifest?tripId=${item.tripId}`}
              key={item.tripId}
            >
              {item.routeName} · {formatTime(item.departureTime)}
            </Link>
          ))}
        </div>
      ) : null}

      <section className="panel panel-pad">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Today&apos;s manifest</h2>
            <p className="panel-sub">
              {trip
                ? `${trip.routeName} · ${formatDate(trip.serviceDate)} · ${formatTime(trip.departureTime)}`
                : 'No assigned trip is available.'}
            </p>
          </div>
          <div className="actions">
            <span className="badge info">{manifest.length} passengers</span>
            {trip ? (
              trip.status === 'scheduled' ? (
                <DriverActionForm action="start" tripId={trip.tripId} label="Start trip" />
              ) : null
            ) : null}
            {trip ? (
              <Link className="btn btn-secondary btn-small" href={`/driver/active?tripId=${trip.tripId}`}>
                Open active trip
              </Link>
            ) : null}
          </div>
        </div>
        {error ? (
          <div className="notice warning">The passenger manifest could not be loaded.</div>
        ) : manifest.length ? (
          <div className="grid">
            {manifest.map((entry) => (
              <article className="route-card" key={entry.bookingId}>
                <div className="route-top">
                  <div>
                    <p className="eyebrow">{entry.bookingCode}</p>
                    <h3 className="route-title">{entry.studentName}</h3>
                    <p className="route-org">{entry.studentNumber}</p>
                  </div>
                  <span
                    className={`badge ${
                      entry.status === 'approved' || entry.status === 'boarded' || entry.status === 'completed'
                        ? 'success'
                        : 'warning'
                    }`}
                  >
                    {entry.status.replaceAll('_', ' ')}
                  </span>
                </div>
                <div className="route-meta">
                  <span className="meta-pill">Pickup · {entry.pickupStopName}</span>
                  <span className="meta-pill">Drop-off · {entry.dropoffStopName ?? 'College destination'}</span>
                </div>
                <div className="actions">
                  {entry.status === 'approved' && (trip?.status === 'boarding' || trip?.status === 'in_progress') ? (
                    <>
                      <DriverActionForm action="boarded" bookingId={entry.bookingId} label="Confirm boarded" />
                      <DriverActionForm action="no_show" bookingId={entry.bookingId} label="No-show" variant="danger" />
                    </>
                  ) : null}
                  {entry.status === 'approved' && trip?.status === 'scheduled' ? (
                    <span className="meta-pill">Start the trip before updating boarding.</span>
                  ) : null}
                  {entry.status === 'boarded' && (trip?.status === 'boarding' || trip?.status === 'in_progress' || trip?.status === 'completed') ? (
                    <DriverActionForm action="completed" bookingId={entry.bookingId} label="Mark dropped off" variant="light" />
                  ) : null}
                  {entry.status === 'requested' ? (
                    <span className="meta-pill">Awaiting admin/operator approval before boarding</span>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty">
            <div className="empty-mark">□</div>
            <h3>No approved passengers</h3>
            <p>Only approved bookings appear on the driver manifest.</p>
          </div>
        )}
      </section>
    </AppShell>
  )
}
