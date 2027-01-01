import { ArrowUpRight, BusFront, CalendarDays, Clock3, UsersRound } from 'lucide-react'
import Link from 'next/link'
import { connection } from 'next/server'

import { DriverActionForm } from '@/components/driver/driver-action-form'
import { TripSwitcher } from '@/components/driver/trip-switcher'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { AppShell } from '@/components/layout/app-shell'
import { formatDate, formatTime } from '@/lib/formatters'
import { getServiceClock } from '@/lib/serviceClock'
import { getDriverManifest, getDriverTrips, type DriverTrip } from '@/lib/supabase/bookings'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { RefreshDashboard } from '../../dashboard/student-activity'
import { isRunning } from '../assignments'
import { ActiveJourney } from './active-journey'
import '../../student-shell.css'
import '../../dashboard/dashboard.css'
import '../../routes/finder.css'
import '../driver.css'
import './active.css'

export const instant = false

async function TripDetails({ trip, db }: { trip: DriverTrip; db: Awaited<ReturnType<typeof createClient>> }) {
  const [record, progress, passengers] = await Promise.all([
    db.from('trips').select('route_id').eq('id', trip.tripId).maybeSingle(),
    db.from('trip_progress').select('current_stop_id, progress_percent, delay_minutes').eq('trip_id', trip.tripId).maybeSingle(),
    getDriverManifest(db, trip.tripId),
  ])
  const routeId = record.data?.route_id
  const [route, schedule] = routeId ? await Promise.all([
    db.from('routes').select('geometry').eq('id', routeId).maybeSingle(),
    db.from('stops').select('id, name, sequence_number, latitude, longitude, scheduled_arrival_time')
      .eq('route_id', routeId).order('sequence_number'),
  ]) : [null, null]
  const stops = (schedule?.data ?? []).map((stop) => ({
    id: stop.id,
    name: stop.name,
    sequenceNumber: stop.sequence_number,
    latitude: stop.latitude,
    longitude: stop.longitude,
    scheduledArrivalTime: stop.scheduled_arrival_time,
  }))
  const assignment = {
    ...trip,
    percent: progress.data?.progress_percent ?? 0,
    delay: progress.data?.delay_minutes ?? 0,
    stopId: progress.data?.current_stop_id ?? '',
    progressFailed: Boolean(progress.error || !routeId || schedule?.error),
    stops: stops.map((stop) => ({ id: stop.id, name: stop.name, time: stop.scheduledArrivalTime })),
  }
  const boarded = passengers.manifest.filter((entry) => entry.status === 'boarded').length

  return (
    <>
      <section className="hub-panel drive-summary" aria-label="Selected trip">
        <div className="drive-identity">
          <i><BusFront size={27} /></i>
          <div>
            <div className="drive-meta">
              <strong>{trip.status.replaceAll('_', ' ')}</strong>
              <Clock3 size={15} />{formatTime(trip.departureTime)} · {formatDate(trip.serviceDate)}
            </div>
            <h2>{trip.routeName}</h2>
            <p>{trip.vehicleName} · {trip.registrationNumber}</p>
          </div>
        </div>
        <div className="drive-actions">
          <Link href={'/driver/manifest?tripId=' + trip.tripId}>
            <UsersRound size={19} />
            <span>Passenger manifest<small>{passengers.error ? 'Count unavailable' : boarded + ' of ' + passengers.manifest.length + ' boarded'}</small></span>
            <ArrowUpRight size={16} />
          </Link>
          {trip.status === 'scheduled' && <DriverActionForm key="start" action="start" tripId={trip.tripId} label="Start trip" />}
          {isRunning(trip) && <DriverActionForm key="complete" action="complete" tripId={trip.tripId} label="Complete trip" />}
        </div>
      </section>
      {(!routeId || schedule?.error) && <p role="alert">Stop schedule unavailable. Refresh to try again.</p>}
      <ActiveJourney trip={assignment} stops={stops} geometry={Array.isArray(route?.data?.geometry) ? route.data.geometry : []}>
        <section id="driver-report" className="hub-panel shift-report">
          <div className="hub-row"><h2>Report a trip issue</h2></div>
          <p>{trip.routeName} · {formatTime(trip.departureTime)}</p>
          <IncidentReportForm tripId={trip.tripId} successMessage="Incident reported." />
        </section>
      </ActiveJourney>
    </>
  )
}

export default async function ActiveDriverTripPage({ searchParams }: { searchParams: Promise<{ tripId?: string }> }) {
  await connection()
  const { profile } = await requireRole(['driver'])
  const { tripId } = await searchParams
  const db = await createClient()
  const { trips, error } = await getDriverTrips(db)
  const trip = trips.find((item) => item.tripId === tripId) ?? trips.find(isRunning) ?? trips[0]
  const clock = getServiceClock()

  return (
    <AppShell profile={profile} activePath="/driver/active" title="Active trip">
      <div className="student-hub driver-hub route-finder active-drive">
        <header className="hub-heading">
          <div>
            <h1>Active trip</h1>
            <div className="service-date">
              <CalendarDays size={16} />{formatDate(clock.date)}
              <span>{clock.simulated && 'Demo · '}{clock.time} PKT</span>
              <RefreshDashboard />
            </div>
          </div>
          {trip && <TripSwitcher path="/driver/active" trips={trips} selected={trip.tripId} />}
        </header>
        {error ? (
          <p role="alert">The active trip could not be loaded. Refresh to try again.</p>
        ) : trip ? (
          <TripDetails key={trip.tripId} trip={trip} db={db} />
        ) : (
          <section className="hub-empty hub-panel">
            <BusFront size={32} />
            <h2>No active trip</h2>
            <p>Your operator has not assigned a trip for today.</p>
          </section>
        )}
      </div>
    </AppShell>
  )
}
