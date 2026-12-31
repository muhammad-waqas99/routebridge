import Link from 'next/link'

import { AppIcon } from '@/components/layout/app-icon'
import { formatTime } from '@/lib/formatters'
import type { BookingSummary } from '@/lib/supabase/bookings'

export function AlternativeConfirmation({ booking }: { booking: BookingSummary }) {
  return (
    <section className="sd-card sd-status-card overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--green-bg)]">

      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">

        <div className="flex items-start gap-4">

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--green-bg)] text-[var(--green)]">
            <AppIcon name="shield" size={23} />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-[var(--green)]">
                Alternative transport arranged
              </h3>

              <span className="rounded-full bg-[var(--green-bg)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--green)]">
                {booking.status}
              </span>
            </div>

            <p className="mt-1 text-sm text-[var(--green)]/80">
              Your missed-bus request has been resolved.
            </p>

            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[var(--green)]">
              <span>
                Booking: {booking.bookingCode}
              </span>

              <span>
                Pickup: {booking.pickupStopName}
              </span>

              <span>
                Route: {booking.routeName}
              </span>
            </div>
          </div>

        </div>

        <div className="shrink-0">
          <span className="text-xs font-semibold text-[var(--green)]">
            Departure
          </span>

          <p className="mt-1 text-lg font-bold text-[var(--green)]">
            {booking.departureTime
              ? formatTime(booking.departureTime)
              : 'Pending'}
          </p>
        </div>

      </div>
    </section>
  )
}

export function BookingStatus({ pendingBooking }: { pendingBooking?: BookingSummary }) {
  return (
    <aside className="sd-card flex flex-col justify-between gap-6 rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-6">
      <div>
        <p className="eyebrow">Booking status</p>
        <h3 className="mt-3 text-xl font-bold">
          {pendingBooking ? pendingBooking.status === 'waitlisted' ? 'On the waitlist' : 'Awaiting approval' : 'No pending requests'}
        </h3>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          {pendingBooking
            ? [pendingBooking.routeName, formatTime(pendingBooking.departureTime), pendingBooking.pickupStopName].join(' · ')
            : 'Your booking history includes completed trips, cancellations and decisions.'}
        </p>
      </div>
      <Link href="/bookings" className="sd-text-action text-sm font-semibold">View my bookings →</Link>
    </aside>
  )
}
