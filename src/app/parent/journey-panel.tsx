import { BusFront, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock3, MapPin } from 'lucide-react'
import { useState } from 'react'

import { CustomSelect } from '@/components/ui/custom-select'
import { formatDate } from '@/lib/formatters'
import { ShuttleScene } from '../bookings/shuttle-scene'
import type { Journey } from './family-data'

interface JourneyProps {
  journeys: Journey[]
  selected: string
  onChange: (id: string) => void
  today: string
}

function TripDetails({ trip }: { trip: Journey }) {
  const completed = trip.status === 'completed'
  const progress = completed ? 100 : trip.progress
  const showProgress = progress !== null && ['completed', 'approved', 'boarded'].includes(trip.status)
  return (
    <div className="family-trip-body">
      <div className="family-points">
        <div><small>Pickup</small>{trip.pickup}</div>
        <div><small>Destination</small>{trip.destination}</div>
      </div>
      {showProgress && (
        <div className="family-progress">
          <div><span>{completed ? 'Journey completed' : 'Reported progress'}</span><strong>{progress}%</strong></div>
          <progress aria-label="Journey progress" max={100} value={progress} />
        </div>
      )}
      {['completed', 'approved', 'boarded'].includes(trip.status) && (
        <div className="family-report">
          {trip.lastStop && <span><MapPin size={16} />Last update at {trip.lastStop}</span>}
          {trip.boardedAt && <span><BusFront size={16} />Boarded {trip.boardedAt}</span>}
          {!trip.lastStop && !trip.boardedAt && <span>Awaiting a stop update</span>}
          {trip.delay !== null && <span><Clock3 size={15} />{trip.delay} min delay</span>}
        </div>
      )}
    </div>
  )
}

function StopSchedule({ trip }: { trip: Journey }) {
  return (
    <div className="family-trip-body">
      <p>Scheduled stops from {trip.origin}</p>
      <ol>
        {trip.stops.map((stop, index) => (
          <li key={stop.id} data-pickup={stop.id === trip.pickupId}>
            <span>{index + 1}</span>
            <div>
              {stop.name}
              {stop.id === trip.pickupId && <small>Pickup</small>}
            </div>
            <time>{stop.time}</time>
          </li>
        ))}
      </ol>
      {!trip.stops.length && <p>Stop times unavailable for this route.</p>}
    </div>
  )
}

export function JourneyPanel({ journeys, selected, onChange, today }: JourneyProps) {
  const [schedule, setSchedule] = useState(false)
  const active = journeys.filter((trip) => trip.date === today &&
    ['approved', 'boarded'].includes(trip.status) && ['scheduled', 'boarding', 'in_progress'].includes(trip.tripStatus))
  const current = active.find((trip) => trip.status === 'boarded') ?? active[0]
  const trip = journeys.find((item) => item.id === selected) ?? current ?? journeys[0]
  const replacement = active.find((item) => item.replacement)
  const index = journeys.indexOf(trip)
  const change = (offset: number) => onChange(journeys[(index + offset + journeys.length) % journeys.length].id)

  return (
    <section id="family-journeys" className="hub-panel family-journey" aria-label="Journey details">
      {!trip ? (
        <div className="hub-empty">
          <BusFront size={32} />
          <h2>No bookings yet</h2>
          <p>Journey details will appear when the student requests a seat.</p>
        </div>
      ) : (
        <>
          <div className="hub-row">
            <h2>{trip === current ? 'Today’s journey' : index === 0 ? 'Latest booking' : 'Booking details'}</h2>
            <div className="route-selection">
              <button aria-label="Previous booking" disabled={journeys.length < 2} onClick={() => change(-1)}>
                <ChevronLeft size={18} />
              </button>
              <CustomSelect
                name="Family bookings" label="Select booking" value={trip.id}
                onValueChange={onChange}
                options={journeys.map((item) => ({ value: item.id, label: item.code }))}
              />
              <button aria-label="Next booking" disabled={journeys.length < 2} onClick={() => change(1)}>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          {replacement && (
            <div className="family-replacement">
              <CheckCircle2 size={18} /> Replacement seat confirmed
              {trip !== replacement && <button onClick={() => onChange(replacement.id)}>View {replacement.code}</button>}
            </div>
          )}
          <div className="family-banner" aria-live="polite">
            <span>{trip.replacement && 'Replacement · '}{trip.status.replaceAll('_', ' ')}</span>
            <h3>{trip.route}</h3>
            <div><CalendarDays size={15} /> {formatDate(trip.date || null)}</div>
            <div><Clock3 size={15} /> {trip.departure}</div>
            <ShuttleScene />
          </div>
          <div className="family-tabs" role="group" aria-label="Journey view">
            <button aria-pressed={!schedule} onClick={() => setSchedule(false)}>Trip details</button>
            <button aria-pressed={schedule} onClick={() => setSchedule(true)}>Stops ({trip.stops.length})</button>
          </div>
          {schedule ? <StopSchedule trip={trip} /> : <TripDetails trip={trip} />}
        </>
      )}
    </section>
  )
}
