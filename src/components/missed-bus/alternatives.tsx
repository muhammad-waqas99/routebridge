'use client'

import {
  Armchair,
  BusFront,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Headset,
  MapPin,
  RefreshCw,
  ShieldCheck,
  TramFront,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'

import { closeMissedBusRequest } from '@/app/actions/missedBus'
import { CancelBookingForm } from '@/components/bookings/cancel-booking-form'
import { OperationForm } from '@/components/ui/operation-form'
import { formatTime } from '@/lib/formatters'
import type { MissedBusRequestSummary, MissedBusTripOption } from '@/lib/supabase/missedBus'
import type { Recommendation } from '@/lib/supabase/recommendations'
import { RecommendationBookingForm } from './recommendation-booking-form'

const groups = ['All', 'Shuttles', 'Emergency', 'Public transit', 'Help'] as const

function groupFor(option: Recommendation) {
  if (option.type === 'emergency_transport') return 'Emergency'
  if (option.type === 'public_transport') return 'Public transit'
  if (option.type === 'admin_help') return 'Help'
  return 'Shuttles'
}

function OfferAction({ option }: { option: Recommendation }) {
  const { booking, status, trip, type } = option
  const emergency = type === 'emergency_transport'
  if (booking) {
    return (
      <div className="miss-booked" role="status">
        <strong>
          {emergency ? 'Emergency transport' : 'Booking'} · {booking.bookingCode}
        </strong>
        <p>
          {booking.status === 'requested' ? 'Awaiting approval' : booking.status.replaceAll('_', ' ')} ·{' '}
          {booking.pickupStopName}
        </p>
        {booking.rejectionReason && <p>{booking.rejectionReason}</p>}
        {!emergency && ['requested', 'approved', 'waitlisted'].includes(booking.status) && (
          <CancelBookingForm bookingId={booking.id} />
        )}
      </div>
    )
  }
  if (type === 'public_transport')
    return <p className="miss-note">Information only. Book directly with the provider.</p>
  if (status === 'pending')
    return (
      <p className="miss-booked" role="status">
        Waiting for college approval.
      </p>
    )
  if (emergency && status === 'approved')
    return (
      <p className="miss-booked">Emergency transport approved. Follow your college admin’s instructions.</p>
    )
  if (emergency && status === 'rejected')
    return <p className="miss-note">Emergency request declined. Contact your college admin for help.</p>
  if (status === 'unavailable')
    return <p className="miss-note">This departure is no longer available. Choose another option.</p>
  if (trip && status === 'available') return <RecommendationBookingForm recommendation={option} />
  return null
}

function PublicDetails({ service }: { service: NonNullable<Recommendation['publicTransport']> }) {
  const { fareMin, fareMax, averageWaitMinutes, transferCount } = service
  return (
    <>
      <p>
        {service.providerName} · {service.mode}
      </p>
      <div className="miss-metrics">
        <div>
          Fare
          <strong>
            {fareMin ?? '—'}
            {fareMax != null && fareMax !== fareMin && '–' + fareMax}
          </strong>
        </div>
        <div>
          Avg. wait<strong>{averageWaitMinutes != null ? averageWaitMinutes + ' min' : '—'}</strong>
        </div>
        <div>
          Transfers<strong>{transferCount ?? '—'}</strong>
        </div>
      </div>
      <details className="miss-more">
        <summary>
          Service and safety <ChevronDown size={17} />
        </summary>
        <p>Crowd level · {service.crowdLevel ?? 'Unknown'}</p>
        {service.serviceNotes && <p>{service.serviceNotes}</p>}
        {service.safetyNotes && <p>{service.safetyNotes}</p>}
      </details>
    </>
  )
}

function Offer({ option, hidden }: { option: Recommendation; hidden: boolean }) {
  const { trip, publicTransport, type, booking } = option
  const group = groupFor(option)
  const Icon =
    group === 'Help'
      ? Headset
      : group === 'Emergency'
        ? ShieldCheck
        : group === 'Public transit'
          ? TramFront
          : BusFront
  const status = booking?.status ?? option.status
  const title =
    trip?.routeName ??
    publicTransport?.name ??
    (group === 'Emergency' ? 'College emergency transport' : 'College admin help')
  return (
    <article className="miss-panel miss-offer" data-group={group} hidden={hidden}>
      <div className="miss-offer-head">
        <i>
          <Icon size={20} />
        </i>
        <span>
          Option {option.rank} · {type.replaceAll('_', ' ')}
        </span>
        {trip && (
          <span className="miss-status" data-status={status}>
            {status.replaceAll('_', ' ')}
          </span>
        )}
      </div>
      <h3>{title}</h3>
      {trip && (
        <>
          <div className="station-pair">
            <span>{trip.originName}</span>
            <span>{trip.destinationName}</span>
          </div>
          <div className="miss-metrics">
            <div>
              <span>
                <Clock3 size={15} />
                Departure
              </span>
              <strong>{formatTime(trip.departureTime)}</strong>
            </div>
            <div>
              <span>
                <Armchair size={15} />
                Seats left
              </span>
              <strong>
                {trip.availableSeats ?? 'Unknown'}
                {trip.totalSeats != null && <small> / {trip.totalSeats}</small>}
              </strong>
            </div>
          </div>
        </>
      )}
      {publicTransport ? (
        <PublicDetails service={publicTransport} />
      ) : (
        !booking && (!trip || type === 'emergency_transport') && <p className="miss-note">{option.reason}</p>
      )}
      <OfferAction option={option} />
    </article>
  )
}

type AlternativesProps = { request: MissedBusRequestSummary; original?: MissedBusTripOption }

export function Alternatives({ request, original }: AlternativesProps) {
  const [filter, setFilter] = useState<(typeof groups)[number]>('All')
  const [refreshing, startRefresh] = useTransition()
  const router = useRouter()
  const summary = useRef<HTMLElement>(null)
  const options = request.recommendations
  const activeFilter = options.some((option) => groupFor(option) === filter) ? filter : 'All'
  const visible = options.filter((option) => activeFilter === 'All' || groupFor(option) === activeFilter)
  const active =
    options.find((option) => option.booking) ?? options.find((option) => option.status === 'pending')
  const pickup = original?.stops.find((stop) => stop.id === request.pickupStopId)
  const status = active?.booking?.status ?? active?.status ?? request.status

  useEffect(() => {
    if (summary.current && summary.current.getBoundingClientRect().top < 72) {
      summary.current.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }, [])

  return (
    <>
      <section ref={summary} tabIndex={-1} className="miss-panel miss-summary" aria-label="Active request">
        <div>
          <h2>
            <CheckCircle2 size={20} />
            Request submitted
            <span className="miss-status" data-status={status}>
              {status.replaceAll('_', ' ')}
            </span>
          </h2>
          <p>
            {original ? original.routeName + ' · ' + formatTime(original.departureTime) : 'Active request'}
          </p>
          {pickup && (
            <p>
              <MapPin size={15} />
              {pickup.name}
            </p>
          )}
          {request.reason && (
            <details className="miss-more">
              <summary>
                View reason <ChevronDown size={16} />
              </summary>
              <p>{request.reason}</p>
            </details>
          )}
        </div>
        <div className="miss-controls">
          <button type="button" onClick={() => startRefresh(() => router.refresh())} disabled={refreshing}>
            <RefreshCw size={16} />
            {refreshing ? 'Refreshing…' : 'Refresh status'}
          </button>
          {!active && (
            <OperationForm action={closeMissedBusRequest}>
              <input type="hidden" name="requestId" value={request.id} />
              <button type="submit">Close request</button>
            </OperationForm>
          )}
        </div>
      </section>
      <div className="miss-results">
        <h2>Recommended alternatives</h2>
        <div className="miss-filters" role="group" aria-label="Filter alternatives">
          {groups.map((group) => {
            const count = options.filter((option) => group === 'All' || groupFor(option) === group).length
            return (
              count > 0 && (
                <button
                  key={group}
                  type="button"
                  aria-pressed={activeFilter === group}
                  onClick={() => setFilter(group)}
                >
                  {group} <span>{count}</span>
                </button>
              )
            )
          })}
        </div>
      </div>
      <div className="miss-grid miss-offers" data-single={visible.length === 1}>
        {options.map((option) => (
          <Offer key={option.id} option={option} hidden={!visible.includes(option)} />
        ))}
      </div>
      {!visible.length && <p role="status">No options found. Refresh to check again.</p>}
      <p className="miss-note">
        Your college or operator reviews seat requests. The driver confirms boarding.
      </p>
    </>
  )
}
