'use client'

import { Disclosure } from '@/components/ui/disclosure'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { RefreshCw, Ticket } from 'lucide-react'
import { useState, useTransition } from 'react'
import type { BookingSummary } from '@/lib/supabase/bookings'
import { formatDateTime, formatDate, formatTime } from '@/lib/formatters'
import { CustomSelect } from '@/components/ui/custom-select'

export function RefreshDashboard() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <button
      type="button"
      aria-label="Refresh dashboard"
      title="Refresh dashboard"
      aria-busy={pending}
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      <RefreshCw size={15} />
    </button>
  )
}

export function BookingHistory({ bookings }: { bookings: BookingSummary[] }) {
  const [filter, setFilter] = useState('')
  const [limit, setLimit] = useState(4)
  const groups = Array.from(new Set(bookings.map((item) => item.status)))
  const selected = groups.includes(filter) ? filter : ''
  const items = bookings.filter((item) => !selected || item.status === selected)
  if (!bookings.length)
    return (
      <div className="hub-empty">
        <Ticket size={28} />
        <h3>No bookings yet</h3>
        <p>Your seat requests will appear here.</p>
        <Link href="/routes">Explore routes</Link>
      </div>
    )
  return (
    <>
      <div className="hub-row history-tools">
        <span>
          {items.length} recent {items.length === 1 ? 'request' : 'requests'}
        </span>
        <CustomSelect
          name="Booking status"
          label="Booking status"
          value={selected}
          options={[
            { value: '', label: 'All statuses' },
            ...groups.map((value) => ({ value, label: value.replaceAll('_', ' ') })),
          ]}
          onValueChange={(value) => {
            setFilter(value)
            setLimit(4)
          }}
        />
      </div>
      {items.slice(0, limit).map((booking) => (
        <Disclosure
          className="booking-line"
          key={booking.id}
          label={
            <>
              <span>
                <strong>{booking.routeName}</strong>
                <small>
                  {booking.bookingCode} · {formatDate(booking.serviceDate)}
                </small>
              </span>
              <span data-status={booking.status}>{booking.status.replaceAll('_', ' ')}</span>
            </>
          }
        >
          <div>
            <p>
              {booking.pickupStopName} → {booking.dropoffStopName ?? booking.destinationName}
            </p>
            <p>Departure · {formatTime(booking.departureTime)}</p>
            <p>Requested {formatDateTime(booking.requestedAt)}</p>
            {booking.rejectionReason && <p>{booking.rejectionReason}</p>}
          </div>
        </Disclosure>
      ))}
      {items.length > limit && (
        <button type="button" className="hub-more" onClick={() => setLimit(limit + 4)}>
          Show more bookings
        </button>
      )}
    </>
  )
}
