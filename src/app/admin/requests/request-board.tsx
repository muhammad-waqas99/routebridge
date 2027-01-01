'use client'

import { Armchair, ArrowUpRight, CalendarClock, Clock3, Ticket } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { reviewBookingRequestAction } from '@/app/actions/bookingOperations'
import { CustomSelect } from '@/components/ui/custom-select'
import { OperationForm } from '@/components/ui/operation-form'
import { formatDate, formatDateTime, formatTime } from '@/lib/formatters'
import type { BookingRequest } from '@/lib/supabase/bookings'
import { MailArt } from '../../notifications/mail-art'
import type { TodayServices } from '../../operator/services'
import { Metrics, NoResults, Notice, OperatorWorkspace, QueueRow, QueueRows, revealPanel, SeatLoad, Toolbar, type ServiceClock } from '../../operator/workspace'

type Props = {
  college: boolean
  requests: BookingRequest[]
  clock: ServiceClock
  services: TodayServices
  selected: string
  failed: boolean
}

function Decision({ item, done }: { item: BookingRequest; done: (message: string) => void }) {
  const [decision, setDecision] = useState('')
  const reject = decision === 'rejected'
  const full = item.status === 'waitlisted' && item.availableSeats < 1

  async function review(data: FormData) {
    const result = await reviewBookingRequestAction({ success: false, message: '' }, data)
    if (!result.success) return result.message
    setDecision('')
    done(item.bookingCode + ' · ' + result.message)
  }

  return (
    <section className="hub-panel ow-detail" id="request-review" aria-label="Request details" tabIndex={-1}>
      <div className="ow-ticket">
        <div><Ticket size={20} />{item.bookingCode}<span>{item.status}</span></div>
        <h2>{item.studentName}</h2>
        <p>{item.studentNumber} · {item.studentEmail ?? 'Email unavailable'}</p>
        <div><CalendarClock size={17} />{item.serviceDate && formatDate(item.serviceDate) + ' · '}{formatTime(item.departureTime)}</div>
      </div>
      <div className="ow-itinerary">
        <h3>{item.routeName}</h3>
        <div className="station-pair"><span>{item.pickupStopName || item.originName}</span><span>{item.destinationName}</span></div>
        {item.pickupStopName && item.pickupStopName !== item.originName && <p>Route starts at {item.originName}</p>}
      </div>
      <SeatLoad reserved={item.reservedSeats} total={item.totalSeats} />
      <p>Requested {formatDateTime(item.requestedAt)} PKT</p>
      {full && <p>Waitlisted until a seat opens up.</p>}
      {!decision ? (
        <div className="ow-actions">
          <button className="btn btn-primary" disabled={full} onClick={() => setDecision('approved')}>Approve and reserve seat</button>
          <button className="btn btn-danger" onClick={() => setDecision('rejected')}>Reject request</button>
        </div>
      ) : (
        <OperationForm className="ow-form" action={review} key={decision}>
          <input type="hidden" name="bookingId" value={item.bookingId} />
          <input type="hidden" name="decision" value={decision} />
          {reject ? (
            <label className="field">Rejection reason
              <textarea className="input" name="rejectionReason" required rows={3} maxLength={500} placeholder="Explain the decision to the student" />
            </label>
          ) : <strong>Confirm a seat for {item.studentName} on {item.routeName}?</strong>}
          <div className="ow-actions">
            <button type="submit" className={reject ? 'btn btn-danger' : 'btn btn-primary'}>{reject ? 'Confirm rejection' : 'Confirm approval'}</button>
            <button type="button" className="btn" onClick={() => setDecision('')}>Cancel</button>
          </div>
        </OperationForm>
      )}
    </section>
  )
}

function Capacity({ services, college }: Pick<Props, 'services' | 'college'>) {
  const [available, setAvailable] = useState(false)
  const rows = services?.filter((trip) => trip.status !== 'cancelled' && (!available || (trip.total ?? 0) > (trip.reserved ?? 0)))
  return (
    <section className="hub-panel ow-detail">
      <div className="hub-row">
        <h2>Today’s capacity</h2>
        <div className="choice-pills">
          <button aria-pressed={!available} onClick={() => setAvailable(false)}>All trips</button>
          <button aria-pressed={available} onClick={() => setAvailable(true)}>Seats free</button>
        </div>
      </div>
      {!rows ? <p>Trip capacity unavailable.</p> : !rows.length ? <p>{available ? 'No matching trips.' : 'No trips scheduled today.'}</p> :
        rows.map((trip) => (
          <details className="ow-capacity" key={trip.id}>
            <summary>{trip.name}<time>{formatTime(trip.time)}</time></summary>
            {trip.total != null && trip.reserved != null ? <SeatLoad reserved={trip.reserved} total={trip.total} /> : <p>Capacity unavailable</p>}
          </details>
        ))}
      <Link href={college ? '/admin/routes' : '/operator/routes'} className="ow-link">View routes <ArrowUpRight size={16} /></Link>
    </section>
  )
}

export function RequestBoard({ requests, selected, services, clock, failed, college }: Props) {
  const [id, setId] = useState(selected)
  const [group, setGroup] = useState('all')
  const [query, setQuery] = useState('')
  const [route, setRoute] = useState('')
  const [sort, setSort] = useState('old')
  const [message, setMessage] = useState('')
  const names = [...new Set(requests.map((row) => row.routeName))].sort()
  const filter = names.includes(route) ? route : ''
  const matches = requests.filter((row) => {
    if (filter && row.routeName !== filter) return false
    if (group === 'full' && row.availableSeats > 0) return false
    if (group === 'waitlisted' && row.status !== group) return false
    return [row.studentName, row.studentEmail, row.studentNumber, row.bookingCode, row.routeName, row.pickupStopName]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase())
  }).sort((a, b) => {
    if (sort === 'seats') return a.availableSeats - b.availableSeats
    const diff = Date.parse(a.requestedAt) - Date.parse(b.requestedAt)
    return sort === 'old' ? diff : -diff
  })
  const missing = Boolean(id && id === selected && !requests.some((row) => row.bookingId === id))
  const item = missing ? undefined : matches.find((row) => row.bookingId === id) ?? matches[0]

  function reset(value: string) {
    setId('')
    setQuery('')
    setRoute('')
    setGroup(value)
  }

  return (
    <OperatorWorkspace title="Booking requests" clock={clock} actions={college &&
      <div className="op-buttons"><Link href="/admin/verification">Student verification <ArrowUpRight size={16} /></Link></div>
    }>
      {failed ? <p role="alert">Could not load requests. Refresh to try again.</p> : <>
        <Metrics selected={group} onSelect={reset} items={[
          { id: 'all', name: 'To review', count: requests.length, Icon: Ticket },
          { id: 'waitlisted', name: 'Waitlisted', count: requests.filter((row) => row.status === 'waitlisted').length, Icon: Clock3 },
          { id: 'full', name: 'On full trips', count: requests.filter((row) => !row.availableSeats).length, Icon: Armchair },
        ]} />
        {!!requests.length && <Toolbar label="Search requests" placeholder="Student, code, stop or route" value={query} onChange={setQuery}>
          <CustomSelect name="route" label="Filter route" value={filter} onValueChange={setRoute}
            options={[{ value: '', label: 'All routes' }, ...names.map((name) => ({ value: name, label: name }))]} />
          <CustomSelect name="order" label="Sort requests" value={sort} onValueChange={setSort}
            options={[{ value: 'old', label: 'Oldest first' }, { value: 'new', label: 'Newest first' }, { value: 'seats', label: 'Fewest seats' }]} />
        </Toolbar>}
        {missing && <p role="status">The linked booking is no longer in the review queue.</p>}
        <Notice message={message} clear={() => setMessage('')} />
        <div className="ow-grid">
          <section className="hub-panel ow-list" aria-label="Request queue">
            <div className="hub-row"><h2>Review queue</h2><span>{matches.length} of {requests.length}</span></div>
            <QueueRows>
              {matches.map((row) => (
                <QueueRow key={row.bookingId} name={row.studentName} detail={row.routeName} icon={row.studentName.slice(0, 1)}
                  active={row.bookingId === item?.bookingId} onClick={() => { setId(row.bookingId); revealPanel('request-review') }}>
                  <span>{row.bookingCode} · {formatTime(row.departureTime)}</span>
                  <span className="ow-badge" data-tone={row.status}>{row.status}</span>
                </QueueRow>
              ))}
            </QueueRows>
            {!requests.length ? <div className="shift-empty ow-clear"><MailArt read /><h3>All requests reviewed</h3><p>New seat requests will appear here.</p></div> :
              !matches.length && <NoResults label="requests" reset={() => reset('all')} />}
          </section>
          {item ? <Decision key={item.bookingId} item={item} done={(text) => { setMessage(text); setId('') }} /> : <Capacity college={college} services={services} />}
        </div>
      </>}
    </OperatorWorkspace>
  )
}
