'use client'

import Link from 'next/link'
import { ArrowUpRight, BusFront, ChevronLeft, ChevronRight, Clock3, MapPinned, UsersRound } from 'lucide-react'
import { useRef, useState } from 'react'

import { DriverActionForm } from '@/components/driver/driver-action-form'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { StatusOverview } from '@/components/layout/status-overview'
import { SearchField } from '@/components/ui/search-field'
import { CustomSelect } from '@/components/ui/custom-select'
import { formatDate, formatTime } from '@/lib/formatters'
import { ShuttleScene } from '../bookings/shuttle-scene'
import { isRunning, type Assignment } from './assignments'
import { ProgressEditor } from './progress-editor'
import { PassengerList } from './passenger-list'

function firstTrip(trips: Assignment[]) {
  const day = trips.filter((trip) => trip.serviceDate === trips[0].serviceDate)
  return day.find(isRunning) ?? day.find((trip) => trip.status === 'scheduled' && trip.passengers.length) ??
    day.find((trip) => trip.status === 'scheduled') ?? trips[0]
}

function TripCard({ trip }: { trip: Assignment }) {
  const [showStops, setShowStops] = useState(false)
  return (
    <>
      <div className="shift-banner" aria-live="polite">
        <span>{trip.status.replaceAll('_', ' ')}</span>
        <h3>{trip.routeName}</h3>
        <p><Clock3 size={16} />{formatTime(trip.departureTime)}<time>{formatDate(trip.serviceDate)}</time></p>
        <ShuttleScene />
      </div>
      <div className="hub-row shift-vehicle">
        <span><BusFront size={18} /><span>{trip.vehicleName} <b>{trip.registrationNumber}</b></span></span>
        <button aria-expanded={showStops} onClick={() => setShowStops(!showStops)}>
          {showStops ? 'Hide stops' : 'View stops'} ({trip.stops.length})
        </button>
      </div>
      {showStops ? (
        <ol className="shift-schedule">
          {trip.stops.map((stop, index) => (
            <li key={stop.id} aria-current={trip.stopId === stop.id ? 'step' : undefined}>
              <span>{index + 1}</span>{stop.name}<time>{formatTime(stop.time)}</time>
            </li>
          ))}
          {!trip.stops.length && <li>No scheduled stops available.</li>}
        </ol>
      ) : (
        <div className="shift-points"><span>{trip.originName}</span><span>{trip.destinationName}</span></div>
      )}
      <div className="hub-row shift-controls">
        <Link href={'/driver/active?tripId=' + trip.tripId}><MapPinned size={17} /> Open trip map <ArrowUpRight size={16} /></Link>
        {trip.status === 'scheduled' && <DriverActionForm action="start" label="Start trip and boarding" tripId={trip.tripId} />}
        {isRunning(trip) && <DriverActionForm action="complete" label="Complete trip" tripId={trip.tripId} />}
      </div>
    </>
  )
}

function Departures({ trips, selected, choose }: {
  trips: Assignment[]
  selected: string
  choose: (trip: Assignment) => void
}) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const statuses = [...new Set(trips.map((trip) => trip.status))]
  const status = statuses.includes(filter) ? filter : ''
  const results = trips.filter((trip) => (!status || trip.status === status) &&
    [trip.routeName, trip.originName, trip.destinationName, trip.vehicleName, trip.registrationNumber,
      formatTime(trip.departureTime), formatDate(trip.serviceDate)].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <section className="hub-panel shift-departures" aria-label="Departure board">
      <div className="hub-row">
        <h2>Departure board</h2>
        <span role="status">{results.length} of {trips.length}</span>
      </div>
      <div className="shift-search">
        <SearchField label="Search departures" placeholder="Route or vehicle" value={query} onChange={setQuery} />
        <CustomSelect label="Trip status" name="tripStatus" value={status} onValueChange={setFilter}
          options={[{ value: '', label: 'All statuses' }, ...statuses.map((value) => ({ value, label: value.replaceAll('_', ' ') }))]} />
      </div>
      <div className="shift-list">
        {results.map((trip) => (
          <button key={trip.tripId} aria-pressed={selected === trip.tripId} onClick={() => choose(trip)}>
            <time>{formatTime(trip.departureTime)}</time>
            <span>
              <strong>{trip.routeName}</strong>
              <small>{formatDate(trip.serviceDate)} · {trip.status.replaceAll('_', ' ')}</small>
            </span>
            <span aria-label="Passengers"><UsersRound size={15} />{trip.manifestFailed ? '—' : trip.passengers.length}</span>
          </button>
        ))}
        {!results.length && (
          <div className="shift-empty">
            No matching departures
            <button onClick={() => { setQuery(''); setFilter('') }}>Clear filters</button>
          </div>
        )}
      </div>
    </section>
  )
}

export function DriverBoard({ trips }: { trips: Assignment[] }) {
  const [selected, setSelected] = useState(() => firstTrip(trips).tripId)
  const card = useRef<HTMLElement>(null)
  const trip = trips.find((item) => item.tripId === selected) ?? firstTrip(trips)
  const index = trips.indexOf(trip)
  function step(offset: number) {
    setSelected(trips[(index + offset + trips.length) % trips.length].tripId)
  }
  function choose(next: Assignment) {
    setSelected(next.tripId)
    if (window.matchMedia('(max-width:840px)').matches) {
      card.current?.focus({ preventScroll: true })
      card.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' })
    }
  }

  return (
    <>
      <div className="hub-grid">
        <section className="hub-panel shift-card" id="driver-trip" tabIndex={-1} ref={card} aria-label="Selected trip">
          <div className="hub-row">
            <h2>Assigned trip</h2>
            <div className="shift-step">
              <button aria-label="Previous trip" disabled={trips.length < 2} onClick={() => step(-1)}><ChevronLeft size={18} /></button>
              {index + 1} / {trips.length}
              <button aria-label="Next trip" disabled={trips.length < 2} onClick={() => step(1)}><ChevronRight size={18} /></button>
            </div>
          </div>
          <TripCard trip={trip} key={trip.tripId} />
        </section>
        <Departures trips={trips} selected={trip.tripId} choose={choose} />
      </div>
      <div className="hub-grid">
        <ProgressEditor trip={trip} key={trip.tripId} />
        <StatusOverview series={[
          { label: 'Assigned trips', values: trips.map((item) => item.status) },
          { label: 'Passengers', values: trips.flatMap((item) => item.passengers.map((entry) => entry.status)) },
        ]} />
      </div>
      <div className="hub-grid shift-bottom">
        <PassengerList trip={trip} key={trip.tripId} />
        <section id="driver-report" className="hub-panel shift-report" key={'report-' + trip.tripId}>
          <div className="hub-row"><h2>Report a trip issue</h2></div>
          <p>{trip.routeName} · {formatTime(trip.departureTime)}</p>
          <IncidentReportForm tripId={trip.tripId} successMessage="Incident reported." />
        </section>
      </div>
    </>
  )
}
