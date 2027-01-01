'use client'

import {
  ArrowRight,
  ArrowUpRight,
  BusFront,
  CalendarDays,
  Check,
  Clock3,
  RefreshCw,
  SearchX,
  Ticket,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition } from 'react'

import { CustomSelect } from '@/components/ui/custom-select'
import { SearchField } from '@/components/ui/search-field'
import { formatDate, formatTime } from '@/lib/formatters'
import type { BookingSummary } from '@/lib/supabase/bookings'
import { BookingDetail, BookingStatus, canCancel } from './booking-detail'

type WorkspaceProps = { bookings: BookingSummary[]; availableRoutes: string[]; failed: boolean }
const tabs = ['All', 'Active', 'History'] as const
type Tab = (typeof tabs)[number]
const orders = [
  { value: 'recent', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest booking' },
  { value: 'departure', label: 'Departure date' },
  { value: 'name', label: 'Route name' },
]

function isActive(item: BookingSummary) {
  return canCancel(item) || item.status === 'boarded'
}

function compare(a: BookingSummary, b: BookingSummary, order: string) {
  if (order === 'name') return a.routeName.localeCompare(b.routeName)
  if (order === 'departure') {
    const departure = (item: BookingSummary) => (item.serviceDate ?? '9999') + (item.departureTime ?? '24:00')
    return departure(a).localeCompare(departure(b))
  }
  const time = Date.parse(a.requestedAt) - Date.parse(b.requestedAt)
  return order === 'oldest' ? time : -time
}

function BookingRow({
  booking,
  selected,
  onSelect,
}: {
  booking: BookingSummary
  selected: boolean
  onSelect: () => void
}) {
  return (
    <article className="booking-row" data-selected={selected}>
      <button type="button" aria-pressed={selected} aria-controls="booking-detail" onClick={onSelect}>
        <span className="booking-row-head">
          <i>
            <BusFront size={20} />
          </i>
          <span>{booking.bookingCode}</span>
          <BookingStatus status={booking.status} />
        </span>
        <strong>{booking.routeName}</strong>
        <span className="station-pair">
          <span>{booking.pickupStopName}</span>
          <span>{booking.dropoffStopName ?? booking.destinationName}</span>
        </span>
        {booking.rejectionReason && <span className="booking-reason">Reason: {booking.rejectionReason}</span>}
        <span className="booking-row-foot">
          <span>
            <CalendarDays size={15} />
            {formatDate(booking.serviceDate)}
          </span>
          <span>
            <Clock3 size={15} />
            {formatTime(booking.departureTime)}
          </span>
          <ArrowUpRight size={18} />
        </span>
      </button>
    </article>
  )
}

export function BookingWorkspace({ bookings, availableRoutes, failed }: WorkspaceProps) {
  const router = useRouter()
  const [pending, refresh] = useTransition()
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<Tab>('All')
  const [status, setStatus] = useState('')
  const [order, setOrder] = useState('recent')
  const [selectedId, setSelectedId] = useState('')
  const [notice, setNotice] = useState('')
  const [limit, setLimit] = useState(5)
  const detail = useRef<HTMLElement>(null)
  const list = useRef<HTMLElement>(null)
  const activeCount = bookings.filter(isActive).length
  const counts = { All: bookings.length, Active: activeCount, History: bookings.length - activeCount }
  const scoped = bookings.filter((booking) => tab === 'All' || isActive(booking) === (tab === 'Active'))
  const statuses = [...new Set(scoped.map((booking) => booking.status))].sort()
  const currentStatus = statuses.includes(status) ? status : ''
  const term = query.toLowerCase().trim()
  const matches = scoped
    .filter(
      (item) =>
        (!currentStatus || currentStatus === item.status) &&
        [
          item.routeName,
          item.bookingCode,
          item.pickupStopName,
          item.dropoffStopName,
          item.originName,
          item.destinationName,
          item.status.replaceAll('_', ' '),
        ]
          .join(' ')
          .toLowerCase()
          .includes(term),
    )
    .sort((a, b) => compare(a, b, order))
  const visible = matches.slice(0, limit)
  const selected = visible.find((item) => item.id === selectedId) ?? visible[0]

  function reset() {
    setQuery('')
    setTab('All')
    setStatus('')
    setOrder('recent')
    setLimit(5)
    setSelectedId('')
  }

  function moveTo(panel: HTMLElement | null) {
    if (!panel) return
    const mobile = window.matchMedia('(max-width: 900px)').matches
    if (!mobile && panel.getBoundingClientRect().top >= 75) return
    panel.focus({ preventScroll: true })
    panel.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }

  const refreshButton = (
    <button
      type="button"
      className="booking-refresh"
      aria-label="Refresh bookings"
      title="Refresh bookings"
      aria-busy={pending}
      disabled={pending}
      onClick={() => refresh(() => router.refresh())}
    >
      <RefreshCw size={18} />
    </button>
  )
  const findLink = (
    <Link className="booking-find" href="/routes">
      Find shuttle <ArrowRight size={17} />
    </Link>
  )

  if (failed || !bookings.length)
    return (
      <section className="finder-empty">
        <Ticket size={36} />
        <h2>{failed ? 'Bookings could not be loaded' : 'No bookings yet'}</h2>
        {failed ? (
          refreshButton
        ) : (
          <>
            <p>Find a shuttle or request an alternative if you missed your bus.</p>
            {findLink}
            <Link href="/missed-bus">Missed My Bus</Link>
          </>
        )}
      </section>
    )

  return (
    <>
      <div className="booking-tools finder-controls">
        <SearchField
          label="Search bookings"
          placeholder="Route, stop or code"
          value={query}
          onChange={(value) => {
            setQuery(value)
            setLimit(5)
          }}
        />
        <CustomSelect
          name="status"
          label="Booking status"
          value={currentStatus}
          disabled={!statuses.length}
          options={[
            { value: '', label: 'All statuses' },
            ...statuses.map((value) => ({ value, label: value.replaceAll('_', ' ') })),
          ]}
          onValueChange={(value) => {
            setStatus(value)
            setLimit(5)
          }}
        />
        <CustomSelect
          name="order"
          label="Sort bookings"
          options={orders}
          value={order}
          onValueChange={setOrder}
        />
        {refreshButton}
        {findLink}
      </div>
      {notice && (
        <div role="status" className="booking-notice">
          <Check size={17} />
          {notice}
          <button type="button" aria-label="Dismiss confirmation" onClick={() => setNotice('')}>
            <X size={17} />
          </button>
        </div>
      )}
      <div className="booking-layout">
        <section ref={list} className="booking-list" tabIndex={-1} aria-label="Booking history">
          <div className="booking-tabs" role="group" aria-label="Booking groups">
            {tabs.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={tab === name}
                onClick={() => {
                  setTab(name)
                  setStatus('')
                  setLimit(5)
                }}
              >
                {name} <span>{counts[name]}</span>
              </button>
            ))}
          </div>
          <div className="booking-count">
            <span role="status">
              {matches.length} of {bookings.length} {bookings.length === 1 ? 'booking' : 'bookings'}
            </span>
            {matches.length > 0 && (query || currentStatus || tab !== 'All' || order !== 'recent') && (
              <button type="button" onClick={reset}>
                Clear filters
              </button>
            )}
          </div>
          {visible.map((item) => (
            <BookingRow
              key={item.id}
              booking={item}
              selected={item.id === selected?.id}
              onSelect={() => {
                setSelectedId(item.id)
                moveTo(detail.current)
              }}
            />
          ))}
          {limit < matches.length && (
            <button type="button" className="booking-more" onClick={() => setLimit(limit + 5)}>
              Show more bookings ({matches.length - limit} remaining)
            </button>
          )}
        </section>
        {selected ? (
          <section
            id="booking-detail"
            className="booking-detail"
            aria-label="Booking details"
            ref={detail}
            tabIndex={-1}
          >
            <BookingDetail
              key={selected.id}
              booking={selected}
              showRoute={Boolean(selected.routeId && availableRoutes.includes(selected.routeId))}
              onCancelled={() => {
                if (tab === 'Active' || currentStatus || term) reset()
                setLimit(bookings.length)
                setSelectedId(selected.id)
                setNotice(selected.bookingCode + ' cancelled.')
              }}
            />
            <button type="button" className="booking-back" onClick={() => moveTo(list.current)}>
              Back to bookings
            </button>
          </section>
        ) : (
          <div className="finder-empty booking-empty">
            <SearchX size={30} />
            <h2>No matching bookings.</h2>
            <button type="button" onClick={reset}>
              Clear filters
            </button>
          </div>
        )}
      </div>
    </>
  )
}
