'use client'

import { ArrowUpRight, CalendarDays } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { CustomSelect } from '@/components/ui/custom-select'
import { formatDate, formatTime } from '@/lib/formatters'
import { SeatLoad } from '../../operator/workspace'
import type { PartnerSchedule } from './network'

export function Capacity({ schedule, today, shared }: { schedule: PartnerSchedule; today: string; shared: string[] }) {
  const [routeId, setRouteId] = useState('')
  const [date, setDate] = useState(today)
  const [limit, setLimit] = useState(1)
  const dates = [...new Set([today, ...schedule.trips.map((trip) => trip.date)])].sort().reverse()
  const rows = schedule.trips.filter((trip) => (!date || trip.date === date) && (!routeId || trip.routeId === routeId))
  if (!date) rows.sort((a, b) => b.date.localeCompare(a.date))
  const routes = new Map(schedule.routes.map((route) => [route.id, route]))

  return (
    <section className="hub-panel campus-queue" id="shared-capacity">
      <div className="hub-row">
        <h2>Route capacity</h2>
        <span aria-live="polite">{rows.length} {rows.length === 1 ? 'departure' : 'departures'}</span>
      </div>
      <div className="partner-pickers">
        <CustomSelect name="route" label="Capacity route" value={routeId} onValueChange={(value) => { setRouteId(value); setLimit(1) }}
          options={[{ value: '', label: 'All routes' }, ...schedule.routes.map((row) => ({ value: row.id, label: row.name }))]} />
        <CustomSelect name="date" label="Capacity date" value={date} onValueChange={(value) => { setDate(value); setLimit(1) }}
          options={[{ value: '', label: 'All dates' }, ...dates.map((day) => ({ value: day, label: day === today ? 'Today' : formatDate(day) }))]} />
      </div>
      {rows.slice(0, limit).map((row) => {
        const route = routes.get(row.routeId)
        return (
          <article key={row.id}>
            <div className="hub-row">
              <h3>{row.name}</h3>
              <span className="ow-badge" data-tone={row.status}>{row.status.replaceAll('_', ' ')}</span>
            </div>
            <div className="station-pair"><span>{route?.origin}</span><span>{route?.destination}</span></div>
            {!shared.includes(row.routeId) && <p>Not shared under a current agreement.</p>}
            <div className="partner-time">
              <CalendarDays size={16} />{formatDate(row.date)} · {formatTime(row.time)}
            </div>
            {row.status !== 'cancelled' && (row.total != null && row.reserved != null
              ? <SeatLoad reserved={row.reserved} total={row.total} /> : <p>Capacity unavailable.</p>)}
            <Link className="ow-link" href={'/admin/partner/shared-transport?routeId=' + row.routeId}>
              Map and stops <ArrowUpRight size={16} />
            </Link>
          </article>
        )
      })}
      {rows.length > limit && <button className="btn" onClick={() => setLimit(limit + 4)}>More departures ({rows.length - limit})</button>}
      {!rows.length && <div className="shift-empty">
        <CalendarDays size={28} /><h3>No departures for this selection</h3>
        {!!schedule.trips.length && <button onClick={() => { setDate(''); setRouteId('') }}>Show all departures</button>}
      </div>}
    </section>
  )
}
