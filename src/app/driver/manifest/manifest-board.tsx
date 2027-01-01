'use client'

import { ArrowDownAZ, ChevronDown, MapPin, SearchX, UsersRound } from 'lucide-react'
import { useRef, useState, useTransition, type ReactNode } from 'react'

import { performDriverAction } from '@/app/actions/driver'
import { CustomSelect } from '@/components/ui/custom-select'
import { SearchField } from '@/components/ui/search-field'
import { formatTime } from '@/lib/formatters'
import type { DriverManifestEntry, DriverTrip } from '@/lib/supabase/bookings'
import { isRunning } from '../assignments'

type Stop = { name: string; time: string | null }
type PassengerAction = 'boarded' | 'no_show' | 'completed'
type BoardProps = {
  trip: DriverTrip
  passengers: DriverManifestEntry[]
  stops: Stop[]
  failed: boolean
  children: ReactNode
}

const statuses = [
  { key: 'approved', label: 'Waiting' },
  { key: 'boarded', label: 'On board' },
  { key: 'completed', label: 'Dropped off' },
  { key: 'no_show', label: 'No-show' },
]

function statusLabel(key: string) {
  return statuses.find((item) => item.key === key)?.label ?? key.replaceAll('_', ' ')
}

function BoardingSummary({ passengers, status, select }: {
  passengers: DriverManifestEntry[]
  status: string
  select: (status: string) => void
}) {
  const [percent, setPercent] = useState(false)
  const total = passengers.length
  const groups = statuses.map((item) => {
    const count = passengers.filter((person) => person.status === item.key).length
    return { ...item, count, share: total ? 100 * count / total : 0 }
  })
  const boarded = passengers.filter(({ status }) => status === 'boarded' || status === 'completed').length

  return (
    <section className="hub-panel boarding-panel" aria-label="Boarding summary">
      <div className="hub-row">
        <h2>Boarding summary</h2>
        <div className="choice-pills">
          <button aria-pressed={!percent} onClick={() => setPercent(false)}>Count</button>
          <button aria-label="Percent" aria-pressed={percent} onClick={() => setPercent(true)}>%</button>
        </div>
      </div>
      <div className="manifest-total">
        <strong>{boarded}<span> / {total}</span></strong> boarded
      </div>
      <div className="manifest-bar" role="progressbar" aria-label="Passengers boarded"
        aria-valuenow={boarded} aria-valuemax={total || 1} aria-valuetext={boarded + ' of ' + total + ' boarded'}>
        <i data-state="boarded" style={{ width: (total ? 100 * boarded / total : 0) + '%' }} />
      </div>
      <div className="manifest-metrics">
        {groups.map(({ key, label, count, share }) => (
          <button key={key} data-state={key} aria-pressed={status === key} disabled={!count && status !== key}
            onClick={() => select(status === key ? '' : key)}>
            <span><i />{label}</span>
            <strong>{percent ? Math.round(share) + '%' : count}</strong>
          </button>
        ))}
      </div>
    </section>
  )
}

function PassengerRow({ person, trip, pickup, dropoff, pending, update }: {
  person: DriverManifestEntry
  trip: DriverTrip
  pickup?: Stop
  dropoff?: Stop
  pending: boolean
  update: (person: DriverManifestEntry, action: PassengerAction) => void
}) {
  const [open, setOpen] = useState(false)
  const running = isRunning(trip)
  const destination = person.dropoffStopName || trip.destinationName
  const initials = person.studentName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('')
  return (
    <article className="manifest-person" data-state={person.status} aria-label={person.studentName}>
      <button className="passenger-identity" aria-expanded={open} onClick={() => setOpen(!open)}>
        <i aria-hidden="true">{initials}</i>
        <span>{person.studentName}<small>{person.studentNumber} · {person.bookingCode}</small></span>
        <ChevronDown size={17} />
      </button>
      <div className="passenger-stop">
        <MapPin size={16} />
        <span>{person.pickupStopName}<small>Pickup{pickup?.time && ' · ' + formatTime(pickup.time)}</small></span>
      </div>
      <span className="passenger-badge"><i />{statusLabel(person.status)}</span>
      <div className="passenger-actions">
        {person.status === 'approved' && running && (
          <>
            <button className="btn btn-danger" disabled={pending} onClick={() => update(person, 'no_show')}>No-show</button>
            <button className="btn btn-primary" disabled={pending} onClick={() => update(person, 'boarded')}>Confirm boarded</button>
          </>
        )}
        {person.status === 'boarded' && (running || trip.status === 'completed') && (
          <button className="btn btn-primary" disabled={pending} onClick={() => update(person, 'completed')}>Mark dropped off</button>
        )}
      </div>
      {open && (
        <dl className="passenger-details">
          <div><dt>Booking code</dt><dd>{person.bookingCode}</dd></div>
          <div><dt>Pickup{pickup?.time && ' · ' + formatTime(pickup.time)}</dt><dd>{person.pickupStopName}</dd></div>
          <div><dt>Drop-off{dropoff?.time && ' · ' + formatTime(dropoff.time)}</dt><dd>{destination}</dd></div>
        </dl>
      )}
    </article>
  )
}

export function ManifestBoard({ trip, passengers, stops, failed, children }: BoardProps) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [pickup, setPickup] = useState('')
  const [byName, setByName] = useState(false)
  const [candidate, setCandidate] = useState<DriverManifestEntry | null>(null)
  const [feedback, setFeedback] = useState({ success: true, message: '' })
  const [pending, start] = useTransition()
  const dialog = useRef<HTMLDialogElement>(null)
  const schedule = new Map(stops.map((stop, index) => [stop.name, { ...stop, index }]))
  const rank = (name: string) => schedule.get(name)?.index ?? stops.length
  const pickups = [...new Set(passengers.map((person) => person.pickupStopName))].sort((a, b) => rank(a) - rank(b))
  const term = query.trim().toLowerCase()
  const visible = passengers.filter((person) =>
    (!status || status === person.status) && (!pickup || pickup === person.pickupStopName) &&
    [person.studentName, person.studentNumber, person.bookingCode, person.pickupStopName, person.dropoffStopName || trip.destinationName]
      .join(' ').toLowerCase().includes(term))
    .sort((a, b) => (byName ? 0 : rank(a.pickupStopName) - rank(b.pickupStopName)) || a.studentName.localeCompare(b.studentName))

  function reset() {
    setQuery('')
    setStatus('')
    setPickup('')
  }

  function save(person: DriverManifestEntry, action: PassengerAction) {
    if (pending) return
    const data = new FormData()
    data.set('bookingId', person.bookingId)
    data.set('action', action)
    start(async () => {
      try {
        const result = await performDriverAction({ success: false, message: '' }, data)
        setFeedback({ ...result, message: result.success ? person.studentName + ' · ' + statusLabel(action) : result.message })
      } catch {
        setFeedback({ success: false, message: 'Update unconfirmed. Refresh the list before trying again.' })
      }
    })
  }

  function update(person: DriverManifestEntry, action: PassengerAction) {
    if (action !== 'no_show') return save(person, action)
    setCandidate(person)
    dialog.current?.showModal()
  }

  const filtered = Boolean(query || status || pickup)
  return (
    <>
      <div className="hub-grid manifest-overview">
        {children}
        {failed ? (
          <section className="hub-panel shift-empty" id="passengers"><p role="alert">Passenger list unavailable. Refresh to retry.</p></section>
        ) : (
          <BoardingSummary passengers={passengers} status={status} select={setStatus} />
        )}
      </div>
      {!failed && (
        <section className="hub-panel manifest-roster" id="passengers" aria-label="Passenger list">
          <div className="hub-row">
            <h2>Passengers <span aria-live="polite">{visible.length} of {passengers.length}</span></h2>
            {filtered && <button className="roster-reset" onClick={reset}>Clear filters</button>}
          </div>
          {!passengers.length ? (
            <div className="shift-empty">
              <UsersRound size={30} />
              <h3>No approved passengers</h3>
              <p>Approved bookings for this departure will appear here.</p>
            </div>
          ) : (
            <>
              <div className="manifest-tools">
                <SearchField label="Search passengers" placeholder="Search passengers" value={query} onChange={setQuery} />
                <CustomSelect name="pickup" label="Pickup stop" value={pickup} onValueChange={setPickup}
                  options={[{ value: '', label: 'All pickup stops' }, ...pickups.map((name) => ({ label: name, value: name }))]} />
                <CustomSelect name="status" label="Passenger status" value={status} onValueChange={setStatus}
                  options={[{ value: '', label: 'All statuses' }, ...statuses.map(({ key, label }) => ({ value: key, label }))]} />
                <button className="manifest-sort" aria-label="Sort by passenger name" title="Sort by passenger name"
                  aria-pressed={byName} onClick={() => setByName(!byName)}><ArrowDownAZ size={19} /></button>
              </div>
              {trip.status === 'scheduled' && <p>Start the trip to record boarding and no-shows.</p>}
              <p role={feedback.success ? 'status' : 'alert'} className="manifest-feedback">{pending ? 'Saving…' : feedback.message}</p>
              {visible.map((person) => (
                <PassengerRow key={person.bookingId} person={person} trip={trip} pending={pending} update={update}
                  pickup={schedule.get(person.pickupStopName)} dropoff={schedule.get(person.dropoffStopName || trip.destinationName)} />
              ))}
              {!visible.length && <div className="shift-empty"><SearchX size={26} /><h3>No matching passengers</h3></div>}
            </>
          )}
        </section>
      )}
      <dialog className="manifest-dialog" ref={dialog} aria-labelledby="no-show-title" onClose={() => setCandidate(null)}>
        <h2 id="no-show-title">Confirm no-show?</h2>
        <p>Mark {candidate?.studentName} absent at {candidate?.pickupStopName}?</p>
        <p>{candidate?.bookingCode} · {trip.routeName}</p>
        <div className="passenger-actions">
          <button className="btn" onClick={() => dialog.current?.close()}>Cancel</button>
          <button className="btn btn-danger" onClick={() => {
            if (candidate) save(candidate, 'no_show')
            dialog.current?.close()
          }}>Confirm no-show</button>
        </div>
      </dialog>
    </>
  )
}
