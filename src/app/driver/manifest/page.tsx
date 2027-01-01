import { ArrowDown, ArrowUpRight, BusFront, CalendarDays, Clock3, MapPinned } from 'lucide-react'
import Link from 'next/link'
import { connection } from 'next/server'

import { DriverActionForm } from '@/components/driver/driver-action-form'
import { TripSwitcher } from '@/components/driver/trip-switcher'
import { AppShell } from '@/components/layout/app-shell'
import { formatDate, formatTime } from '@/lib/formatters'
import { getServiceClock } from '@/lib/serviceClock'
import { getDriverManifest, getDriverTrips, type DriverTrip } from '@/lib/supabase/bookings'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { ShuttleScene } from '../../bookings/shuttle-scene'
import { RefreshDashboard } from '../../dashboard/student-activity'
import { isRunning } from '../assignments'
import { ManifestBoard } from './manifest-board'
import '../../student-shell.css'
import '../../dashboard/dashboard.css'
import '../driver.css'
import './manifest.css'

export const instant = false

function TripSummary({ trip }: { trip: DriverTrip }) {
  return (
    <section className="hub-panel manifest-trip" aria-label="Selected trip">
      <div className="shift-banner">
        <span>{trip.status.replaceAll('_', ' ')}</span>
        <h2>{trip.routeName}</h2>
        <p><Clock3 size={16} />{formatTime(trip.departureTime)}<time>{formatDate(trip.serviceDate)}</time></p>
        <ShuttleScene />
      </div>
      <div className="hub-row shift-vehicle">
        <span><BusFront size={18} /><span>{trip.vehicleName} <b>{trip.registrationNumber}</b></span></span>
      </div>
      <div className="hub-row shift-controls">
        <Link href={'/driver/active?tripId=' + trip.tripId}><MapPinned size={17} /> Open active trip <ArrowUpRight size={16} /></Link>
        {trip.status === 'scheduled' && <DriverActionForm action="start" tripId={trip.tripId} label="Start trip" />}
        {trip.status !== 'scheduled' && <a href="#passengers">View passengers <ArrowDown size={16} /></a>}
      </div>
    </section>
  )
}

export default async function DriverManifestPage({ searchParams }: { searchParams: Promise<{ tripId?: string }> }) {
  await connection()
  const { profile } = await requireRole(['driver'])
  const { tripId } = await searchParams
  const db = await createClient()
  const { trips, error } = await getDriverTrips(db)
  const trip = trips.find((item) => item.tripId === tripId) ?? trips.find(isRunning) ?? trips[0]
  const clock = getServiceClock()
  const [result, route] = trip ? await Promise.all([
    getDriverManifest(db, trip.tripId, 'all'),
    db.from('trips').select('route_id').eq('id', trip.tripId).maybeSingle(),
  ]) : [null, null]
  const routeId = route?.data?.route_id
  const schedule = routeId ? await db.from('stops').select('name, scheduled_arrival_time')
    .eq('route_id', routeId).order('sequence_number') : null
  const stops = (schedule?.data ?? []).map((stop) => ({ name: stop.name, time: stop.scheduled_arrival_time }))

  return (
    <AppShell profile={profile} activePath="/driver/manifest" title="Passenger manifest">
      <div className="student-hub driver-hub manifest-hub">
        <header className="hub-heading">
          <div>
            <h1>Passenger manifest</h1>
            <div className="service-date">
              <CalendarDays size={16} />{formatDate(clock.date)}
              <span>{clock.simulated && 'Demo · '}{clock.time} PKT</span>
              <RefreshDashboard />
            </div>
          </div>
          {trip && <TripSwitcher path="/driver/manifest" trips={trips} selected={trip.tripId} />}
        </header>
        {error ? (
          <p role="alert">Could not load assigned trips. Refresh to retry.</p>
        ) : trip && result ? (
          <ManifestBoard key={trip.tripId} trip={trip} stops={stops} passengers={result.manifest} failed={Boolean(result.error)}>
            <TripSummary trip={trip} />
          </ManifestBoard>
        ) : (
          <section className="hub-empty hub-panel">
            <BusFront size={32} />
            <h2>No assigned trips</h2>
            <p>Your passenger list will appear when your operator assigns a trip.</p>
          </section>
        )}
      </div>
    </AppShell>
  )
}
