'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { CustomSelect } from '@/components/ui/custom-select'
import { formatDate, formatTime } from '@/lib/formatters'
import type { DriverTrip } from '@/lib/supabase/bookings'

export function TripSwitcher({ trips, selected, path }: {
  trips: DriverTrip[]
  selected: string
  path: '/driver/active' | '/driver/manifest'
}) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const index = trips.findIndex((item) => item.tripId === selected)
  const disabled = pending || trips.length < 2
  function choose(id: string) {
    if (selected !== id) start(() => router.push(path + '?tripId=' + encodeURIComponent(id), { scroll: false }))
  }

  return (
    <div className="route-selection drive-picker" aria-busy={pending}>
      <button aria-label="Previous trip" disabled={disabled} onClick={() => choose(trips[(index + trips.length - 1) % trips.length].tripId)}><ChevronLeft size={18} /></button>
      <CustomSelect name="departure" label="Choose trip" value={selected} disabled={disabled} onValueChange={choose}
        options={trips.map((trip) => ({
          value: trip.tripId,
          label: formatTime(trip.departureTime) + ' · ' + trip.routeName + ' · ' + formatDate(trip.serviceDate),
        }))} />
      <button aria-label="Next trip" disabled={disabled} onClick={() => choose(trips[(index + 1) % trips.length].tripId)}><ChevronRight size={18} /></button>
    </div>
  )
}
