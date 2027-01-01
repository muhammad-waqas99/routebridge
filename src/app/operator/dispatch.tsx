'use client'

import { ArrowUpRight, BusFront, ChevronLeft, ChevronRight, Clock3, ContactRound, Route } from 'lucide-react'
import Link from 'next/link'
import { useRef, useState } from 'react'

import { saveOperatorChange } from '@/app/actions/operations'
import { StatusOverview } from '@/components/layout/status-overview'
import { CustomSelect } from '@/components/ui/custom-select'
import { OperationForm } from '@/components/ui/operation-form'
import { SearchField } from '@/components/ui/search-field'
import { formatDate, formatTime } from '@/lib/formatters'
import { ShuttleScene } from '../bookings/shuttle-scene'
import type { Departure, Fleet, Service } from './fleet'
import { driverStatuses, options, vehicleStatuses } from './setup'

function DepartureCard({ trip, route }: { trip: Departure; route: Service }) {
  const [expanded, setExpanded] = useState(false)
  const [available, setAvailable] = useState(false)
  const seats = trip.seats
  const reserved = trip.reserved
  return (
    <>
      <div className="shift-banner" aria-live="polite">
        <span>{trip.status.replaceAll('_', ' ')}</span>
        <h3>{route.name}</h3>
        <p><Clock3 size={16} />{formatTime(trip.time)}<time>{formatDate(trip.date)}</time></p>
        <ShuttleScene />
      </div>
      <div className="op-assignment">
        <span><BusFront size={17} />{trip.vehicle}</span>
        <span><ContactRound size={17} />{trip.driver}</span>
        <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Hide' : 'View'} stops ({route.stops.length})</button>
      </div>
      {expanded && (
        <ol className="shift-schedule">
          {route.stops.map((stop, index) => (
            <li key={stop.id}><span>{index + 1}</span>{stop.name}<time>{formatTime(stop.time)}</time></li>
          ))}
          {!route.stops.length && <li>No stops scheduled.</li>}
        </ol>
      )}
      {seats !== null && reserved !== null ? (
        <button className="op-load" aria-pressed={available} onClick={() => setAvailable(!available)}>
          <span>{available ? 'Available seats' : 'Reserved seats'}</span>
          <strong>{available ? Math.max(0, seats - reserved) : reserved} / {seats}</strong>
          <span className="seat-fill"><i style={{ width: Math.min(100, Math.max(0, (available ? seats - reserved : reserved) * 100 / (seats || 1))) + '%' }} /></span>
        </button>
      ) : <p>Capacity unavailable</p>}
    </>
  )
}

type StatusProps = { id: string; value: string; vehicle: boolean; onSaved?: (value: string) => void }

export function StatusForm({ id, value, vehicle, onSaved }: StatusProps) {
  const [status, setStatus] = useState(value)
  async function save(data: FormData) {
    const error = await saveOperatorChange(vehicle ? 'vehicleStatus' : 'driverStatus', data)
    if (!error) onSaved?.(status)
    return error
  }
  return (
    <OperationForm action={save} className="op-update">
      <input name={vehicle ? 'vehicleId' : 'driverUserId'} type="hidden" value={id} />
      <CustomSelect name="status" label={vehicle ? 'Vehicle status' : 'Driver verification'} value={status}
        onValueChange={setStatus} options={options(vehicle ? vehicleStatuses : driverStatuses)} />
      <button type="submit" className="btn btn-primary" disabled={status === value}>Update</button>
    </OperationForm>
  )
}

const tabs = ['Vehicles', 'Drivers', 'Trips', 'Routes']
type Filter = { tab: number; focus: string }

export function Dispatch({ fleet, today }: { fleet: Fleet; today: string }) {
  const [filter, setFilter] = useState<Filter>({ tab: 0, focus: '' })
  const [date, setDate] = useState(today)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const preview = useRef<HTMLElement>(null)
  const { vehicles, drivers, routes, trips } = fleet
  const dates = [...new Set([today, ...trips.map((trip) => trip.date)])].sort().reverse()
  const departures = trips.filter((trip) => !date || trip.date === date)
  const priority = departures.find((trip) => ['boarding', 'in_progress'].includes(trip.status)) ??
    departures.find((trip) => trip.status === 'scheduled') ?? departures[0]
  const current = departures.find((trip) => trip.id === selected) ?? priority
  const index = departures.indexOf(current)
  const routeMap = new Map(routes.map((route) => [route.id, route]))
  const route = current && routeMap.get(current.routeId)
  const { tab, focus } = filter
  const series = [vehicles, drivers, departures, routes].map((items, i) => ({
    label: tabs[i], values: items.map((item) => item.status),
  }))
  const statuses = [...new Set(series[tab].values)]
  const status = statuses.includes(focus) ? focus : ''
  const term = query.trim().toLowerCase()
  const rows = [
    vehicles.map((item) => ({ ...item, detail: item.registration + ' · ' + item.seats + ' seats' })),
    drivers.map((item) => ({ ...item, detail: item.email + ' · ' + item.license })),
    departures.map((item) => ({
      ...item, name: formatTime(item.time) + ' · ' + routeMap.get(item.routeId)?.name,
      detail: [formatDate(item.date), item.vehicle, item.driver].join(' · '),
    })),
    routes.map((item) => ({ ...item, detail: item.origin + ' → ' + item.destination + ' · ' + item.stops.length + ' stops' })),
  ][tab].filter((item) => (!status || item.status === status) &&
    [item.name, item.detail, item.status.replaceAll('_', ' ')].join(' ').toLowerCase().includes(term))

  function changeFilter(next: Filter) {
    setFilter(next)
    setQuery('')
  }

  function step(direction: number) {
    setSelected(departures[(index + direction + departures.length) % departures.length].id)
  }

  function showTrip(id: string) {
    setSelected(id)
    preview.current?.focus({ preventScroll: true })
    preview.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }

  return (
    <>
      <div className="hub-grid op-dispatch">
        <section ref={preview} className="hub-panel shift-card" aria-label="Departure preview" id="departure" tabIndex={-1}>
          <div className="hub-row">
            <h2>Departures</h2>
            <div className="shift-step">
              <button aria-label="Previous departure" disabled={departures.length < 2} onClick={() => step(-1)}><ChevronLeft size={18} /></button>
              {index + 1} / {departures.length}
              <button aria-label="Next departure" disabled={departures.length < 2} onClick={() => step(1)}><ChevronRight size={18} /></button>
            </div>
          </div>
          <div className="op-pickers">
            <CustomSelect label="Service day" name="day" value={date}
              options={[{ value: '', label: 'All dates' }, ...dates.map((day) => ({ value: day, label: day === today ? 'Today' : formatDate(day) }))]}
              onValueChange={(value) => { setDate(value); setSelected(''); changeFilter({ tab: 2, focus: '' }) }} />
            <CustomSelect name="trip" label="Select departure" value={current?.id ?? ''} disabled={!current}
              placeholder="No departures" onValueChange={setSelected}
              options={departures.map((trip) => ({
                value: trip.id, label: formatTime(trip.time) + ' · ' + routeMap.get(trip.routeId)?.name + (!date ? ' · ' + formatDate(trip.date) : ''),
              }))} />
          </div>
          {current && route ? <DepartureCard key={current.id} trip={current} route={route} /> : (
            <div className="shift-empty"><BusFront size={30} /><h3>No departures for this day</h3><p>Choose another day or schedule a trip.</p></div>
          )}
        </section>
        <div className="op-breakdown">
          <StatusOverview series={series} selection={{ tab, focus: status }} onSelect={changeFilter} />
          <div className="hub-panel op-links">
            <Link href="/operator/vehicles#vehicles"><BusFront size={19} />Manage vehicles<ArrowUpRight size={16} /></Link>
            <Link href="/operator/routes"><Route size={19} />Manage routes<ArrowUpRight size={16} /></Link>
          </div>
        </div>
      </div>
      <section className="hub-panel op-directory" aria-label="Fleet directory">
        <div className="hub-row">
          <h2>Fleet directory <small>{rows.length} of {series[tab].values.length}</small></h2>
          <div className="shift-filters">
            {tabs.map((name, i) => (
              <button key={name} aria-pressed={tab === i} onClick={() => changeFilter({ tab: i, focus: '' })}>{name}</button>
            ))}
          </div>
        </div>
        <div className="op-tools">
          <SearchField label="Search fleet" placeholder={'Search ' + tabs[tab].toLowerCase()} value={query} onChange={setQuery} />
          <CustomSelect name="filter" label="Filter status" value={status}
            options={[{ value: '', label: 'All statuses' }, ...options(statuses)]}
            onValueChange={(value) => setFilter({ tab, focus: value })} />
        </div>
        {rows.map((item) => (
          <article key={item.id}>
            <div>
              <h3>{item.name}</h3>
              <p>{item.detail}</p>
            </div>
            <span className="op-status">{item.status.replaceAll('_', ' ')}</span>
            {tab < 2 && <StatusForm key={item.status} vehicle={tab === 0} id={item.id} value={item.status} />}
            {tab === 2 && <button aria-pressed={current?.id === item.id} onClick={() => showTrip(item.id)}>View departure <ArrowUpRight size={16} /></button>}
          </article>
        ))}
        {!rows.length && (
          <div className="shift-empty">
            <h3>No matching {tabs[tab].toLowerCase()}</h3>
            {(status || term) && <button onClick={() => changeFilter({ tab, focus: '' })}>Clear filters</button>}
          </div>
        )}
      </section>
    </>
  )
}
