'use client'

import { CalendarDays, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react'
import { useState } from 'react'

import { CustomSelect } from '@/components/ui/custom-select'
import { formatDate, formatTime } from '@/lib/formatters'
import type { getServiceClock } from '@/lib/serviceClock'
import type { DriverTrip } from '@/lib/supabase/bookings'
import type { NotificationItem } from '@/lib/supabase/operations'
import { ShuttleScene } from '../bookings/shuttle-scene'
import { isRunning } from '../driver/assignments'
import { Inbox } from './inbox'
import { TripLinks } from './notification-detail'

type Props = {
  updates: NotificationItem[]
  trips: DriverTrip[]
  clock: ReturnType<typeof getServiceClock>
  partial: boolean
  failed: boolean
  hasOlder: boolean
}

export function DriverInbox({ updates, trips, clock, partial, failed, hasOlder }: Props) {
  const [selected, setSelected] = useState('')
  const trip = trips.find((item) => item.tripId === selected)
  const items = trip ? updates.filter((item) => item.data.assignedTripId === trip.tripId) : updates
  const suggested = trip ?? trips.find(isRunning) ?? trips.find((item) => item.status === 'scheduled') ?? trips[0]
  const choices = [
    { value: '', label: 'All departures' },
    ...trips.map((item) => ({
      value: item.tripId,
      label: formatTime(item.departureTime) + ' · ' + item.routeName + (item.serviceDate === clock.date ? '' : ' · ' + formatDate(item.serviceDate)),
    })),
  ]
  const index = trip ? trips.indexOf(trip) + 1 : 0
  function step(direction: number) {
    setSelected(choices[(index + direction + choices.length) % choices.length].value)
  }

  return (
    <div className="route-finder notification-center student-hub driver-hub driver-notices">
      <header className="hub-heading">
        <div>
          <h1>Notifications</h1>
          <div className="service-date">
            <CalendarDays size={16} />{formatDate(clock.date)}
            <span>{clock.simulated && 'Demo · '}{clock.time} PKT</span>
          </div>
        </div>
        {trips.length > 0 && (
          <div className="route-selection drive-picker">
            <button aria-label="Previous departure filter" onClick={() => step(-1)}><ChevronLeft size={18} /></button>
            <CustomSelect name="departure" label="Filter by departure" value={trip?.tripId ?? ''} options={choices} onValueChange={setSelected} />
            <button aria-label="Next departure filter" onClick={() => step(1)}><ChevronRight size={18} /></button>
          </div>
        )}
      </header>
      {partial && <p role="alert">Some trip or report details are unavailable. Refresh to retry.</p>}
      <div className={!items.length && suggested && !failed ? 'hub-grid notice-quiet' : 'driver-inbox'}>
        <Inbox key={trip?.tripId ?? 'all'} items={items} role="driver" failed={failed} hasOlder={hasOlder}
          onClearTrip={trip ? () => setSelected('') : undefined} />
        {!items.length && suggested && !failed && (
          <section className="hub-panel notice-trip" aria-label="Assigned trip">
            <div className="shift-banner">
              <span>{suggested.status.replaceAll('_', ' ')}</span>
              <h2>{suggested.routeName}</h2>
              <p><Clock3 size={16} />{formatTime(suggested.departureTime)}<time>{formatDate(suggested.serviceDate)}</time></p>
              <ShuttleScene />
            </div>
            <TripLinks id={suggested.tripId} />
          </section>
        )}
      </div>
    </div>
  )
}
