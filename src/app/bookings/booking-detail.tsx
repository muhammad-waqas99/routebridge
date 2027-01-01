'use client'

import { ArrowUpRight, CalendarDays, Check, ChevronDown, Copy, Flag, XCircle } from 'lucide-react'
import Link from 'next/link'
import { useState, useTransition } from 'react'

import { cancelStudentBooking } from '@/app/actions/bookingOperations'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { formatDate, formatDateTime, formatTime } from '@/lib/formatters'
import type { BookingSummary } from '@/lib/supabase/bookings'
import { ShuttleScene } from './shuttle-scene'

const statusTips: Record<string, string> = {
  requested: 'Your seat request is awaiting approval.',
  approved: 'Your seat is confirmed. Have your booking code ready at pickup.',
  waitlisted: 'You’re on the waitlist. A seat has not been confirmed yet.',
  boarded: 'The driver has marked you as boarded.',
  completed: 'Your trip is complete.',
  cancelled: 'This booking was cancelled.',
  rejected: 'Your seat request was declined.',
  no_show: 'The driver marked you as absent at pickup.',
}

export function canCancel(booking: BookingSummary) {
  return ['requested', 'approved', 'waitlisted'].includes(booking.status)
}

export function BookingStatus({ status }: { status: string }) {
  return (
    <span className="booking-status" data-status={status}>
      {status.replaceAll('_', ' ')}
    </span>
  )
}

function CopyCode({ code }: { code: string }) {
  const [result, setResult] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setResult('Copied')
    } catch {
      setResult('Select the code to copy it manually.')
    }
  }
  return (
    <div className="booking-code">
      <strong>{code}</strong>
      <button type="button" aria-label="Copy booking code" title="Copy booking code" onClick={copy}>
        {result === 'Copied' ? <Check size={16} /> : <Copy size={16} />}
      </button>
      <span role="status">{result}</span>
    </div>
  )
}

function CancelRequest({ booking, onCancelled }: { booking: BookingSummary; onCancelled: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const [pending, start] = useTransition()
  const [error, setError] = useState('')

  function confirm() {
    const data = new FormData()
    data.set('bookingId', booking.id)
    start(async () => {
      try {
        const result = await cancelStudentBooking({ success: false, message: '' }, data)
        if (result.success) onCancelled()
        else setError(result.message)
      } catch {
        setError('Could not verify cancellation. Refresh bookings to check the status.')
      }
    })
  }

  return (
    <div className="booking-cancel">
      {!confirming ? (
        <button type="button" onClick={() => setConfirming(true)}>
          <XCircle size={17} />
          Cancel booking
        </button>
      ) : (
        <div role="group" aria-label="Confirm cancellation">
          <strong>Cancel booking {booking.bookingCode}?</strong>
          <p>
            {booking.status === 'waitlisted'
              ? 'You’ll lose your place on the waitlist.'
              : 'Any reserved seat will be released.'}
          </p>
          {error && <p role="alert">{error}</p>}
          <div>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setConfirming(false)
                setError('')
              }}
            >
              Keep booking
            </button>
            <button type="button" disabled={pending} onClick={confirm}>
              {pending ? 'Cancelling…' : 'Confirm cancellation'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function ReportIssue({ booking }: { booking: BookingSummary }) {
  const [reported, setReported] = useState(false)
  return (
    <details
      className="booking-issue"
      onResetCapture={() => setReported(true)}
      onInput={() => setReported(false)}
    >
      <summary>
        <Flag size={17} />
        Report a trip issue <ChevronDown size={17} />
      </summary>
      <IncidentReportForm bookingId={booking.id} tripId={booking.tripId} />
      {reported && (
        <p className="booking-reported" role="status">
          <Check size={17} />
          Incident reported.
        </p>
      )}
    </details>
  )
}

type DetailProps = {
  booking: BookingSummary
  showRoute: boolean
  onCancelled: () => void
}

export function BookingDetail({ booking, showRoute, onCancelled }: DetailProps) {
  return (
    <>
      <div className="booking-detail-head">
        <h2>Booking details</h2>
        <BookingStatus status={booking.status} />
      </div>
      <div className="booking-banner">
        <div>
          <span>Shuttle departure</span>
          <strong>{formatTime(booking.departureTime)}</strong>
          <span>
            <CalendarDays size={16} />
            {formatDate(booking.serviceDate)}
          </span>
        </div>
        <ShuttleScene />
      </div>
      <div className="booking-route">
        <h3>{booking.routeName}</h3>
        {showRoute && (
          <Link href={'/routes/' + booking.routeId}>
            View route <ArrowUpRight size={16} />
          </Link>
        )}
      </div>
      <dl className="booking-itinerary">
        <div>
          <dt>Pickup</dt>
          <dd>{booking.pickupStopName}</dd>
        </div>
        <div>
          <dt>Drop-off</dt>
          <dd>{booking.dropoffStopName ?? booking.destinationName}</dd>
        </div>
      </dl>
      {booking.pickupStopName !== booking.originName && (
        <p className="booking-origin">Route starts at {booking.originName}</p>
      )}
      <div className="booking-stub">
        <div>
          <span>Booking code</span>
          <CopyCode code={booking.bookingCode} />
        </div>
        <div>
          <span>Requested</span>
          <time>{formatDateTime(booking.requestedAt)}</time>
        </div>
      </div>
      <p className="booking-tip">{statusTips[booking.status] ?? booking.status.replaceAll('_', ' ')}</p>
      {canCancel(booking) && <CancelRequest booking={booking} onCancelled={onCancelled} />}
      {['approved', 'boarded', 'completed'].includes(booking.status) && <ReportIssue booking={booking} />}
    </>
  )
}
