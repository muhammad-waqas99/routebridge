import { ArrowUpRight, UsersRound } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { DriverActionForm } from '@/components/driver/driver-action-form'
import { SearchField } from '@/components/ui/search-field'
import { formatTime } from '@/lib/formatters'
import { isRunning, type Assignment } from './assignments'

export function PassengerList({ trip }: { trip: Assignment }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const { passengers } = trip
  const boarding = isRunning(trip)
  const visible = passengers.filter((item) => (!status || item.status === status) &&
    [item.studentName, item.studentNumber, item.bookingCode, item.pickupStopName, item.dropoffStopName]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <section className="hub-panel shift-passengers" id="driver-passengers" aria-label="Passenger manifest">
      <div className="hub-row">
        <h2>Passenger manifest</h2>
        <Link href={'/driver/manifest?tripId=' + trip.tripId}>Full list <ArrowUpRight size={16} /></Link>
      </div>
      <p>{trip.routeName} · {formatTime(trip.departureTime)}</p>
      {trip.manifestFailed ? <p role="alert">Passenger list unavailable. Refresh to try again.</p> : !passengers.length ? (
        <div className="shift-empty">
          <UsersRound size={28} />
          <h3>No approved passengers</h3>
          <p>Approved and boarded students appear here.</p>
        </div>
      ) : (
        <>
          <div className="shift-filters">
            {['', 'approved', 'boarded'].map((key) => (
              <button key={key} aria-pressed={key === status} onClick={() => setStatus(key)}>
                {key || 'All'} {passengers.filter((item) => !key || item.status === key).length}
              </button>
            ))}
          </div>
          <SearchField label="Search passengers" placeholder="Student, booking code or stop" value={query} onChange={setQuery} />
          {visible.map((item) => (
            <article key={item.bookingId}>
              <div className="hub-row">
                <h3>{item.studentName}</h3>
                <span>{item.status}</span>
              </div>
              <p>{item.studentNumber} · {item.bookingCode}</p>
              <p>Pickup at {item.pickupStopName}</p>
              {item.dropoffStopName && <p>Drop-off at {item.dropoffStopName}</p>}
              {trip.status === 'scheduled' && <p>Start this trip to record boarding.</p>}
              {item.status === 'approved' && boarding && (
                <div className="shift-buttons">
                  <DriverActionForm action="boarded" bookingId={item.bookingId} label="Mark boarded" />
                  <DriverActionForm action="no_show" bookingId={item.bookingId} label="Mark no-show" variant="danger" />
                </div>
              )}
              {item.status === 'boarded' && (boarding || trip.status === 'completed') && (
                <DriverActionForm action="completed" bookingId={item.bookingId} label="Mark dropped off" />
              )}
            </article>
          ))}
          {!visible.length && (
            <div className="shift-empty">
              No matching passengers
              <button onClick={() => { setQuery(''); setStatus('') }}>Clear filters</button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
