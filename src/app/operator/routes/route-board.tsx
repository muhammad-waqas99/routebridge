'use client'

import Link from 'next/link'
import { useState, useSyncExternalStore } from 'react'
import { BusFront, CalendarDays, CalendarOff, Check, ChevronRight, Clock3, Handshake, MapPin, Plus, Route, SearchX, X } from 'lucide-react'
import { CustomSelect } from '@/components/ui/custom-select'
import { SearchField } from '@/components/ui/search-field'
import { formatDate, formatTime } from '@/lib/formatters'
import { RefreshDashboard } from '../../dashboard/student-activity'
import type { ManagedRoute, RouteBoardProps } from './managed-routes'
import { RouteInspector } from './route-inspector'
import { RouteEditor, type EditorKind } from './route-editor'

const orders = [
  { value: 'time', label: 'Next departure' },
  { value: 'name', label: 'Route name' },
  { value: 'duration', label: 'Shortest ride' },
  { value: 'stops', label: 'Most stops' },
  { value: 'fare', label: 'Lowest fare' },
]

function watchLayout(update: () => void) {
  const screen = matchMedia('(max-width: 900px)')
  screen.addEventListener('change', update)
  return () => screen.removeEventListener('change', update)
}

function compare(a: ManagedRoute, b: ManagedRoute, order: string) {
  if (order === 'duration') return a.duration - b.duration
  if (order === 'stops') return b.stops.length - a.stops.length
  if (order === 'fare') return (a.fare ?? Infinity) - (b.fare ?? Infinity)
  if (order === 'name') return a.name.localeCompare(b.name)
  return (a.next?.time ?? '99').localeCompare(b.next?.time ?? '99')
}

function reveal(id: string) {
  requestAnimationFrame(() => {
    const target = document.getElementById(id)
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'nearest' })
  })
}

function RouteCard({ route, selected, preview, partners }: {
  route: ManagedRoute
  selected: boolean
  preview: () => void
  partners?: string[]
}) {
  return (
    <article className="finder-card" data-selected={selected}>
      <button className="card-preview" onClick={preview} aria-pressed={selected}>
        <span className="route-name"><i><BusFront size={19} /></i><strong>{route.name}</strong><ChevronRight size={18} /></span>
        <span className="sr-only">View map and schedule</span>
        <span className="station-pair"><span>{route.origin}</span><span>{route.destination}</span></span>
        <span className="ride-stats">
          <span><Clock3 size={15} />{route.duration} min</span>
          <span><MapPin size={15} />{route.stops.length} {route.stops.length === 1 ? 'stop' : 'stops'}</span>
          <span>{route.fare == null ? 'No fare listed' : 'PKR ' + route.fare.toLocaleString('en-PK')}</span>
        </span>
        {partners && <span className="partner-access" data-shared={partners.length > 0}>
          <Handshake size={17} />{partners.length ? 'Shared with ' + partners.join(', ') : 'Not shared'}
        </span>}
        <span className="mr-card-base">
          <span data-active={route.status === 'active'}>{route.status}</span>
          <span>{route.next ? route.next.status.replaceAll('_', ' ') + ' · ' + formatTime(route.next.time) :
            route.runsToday ? 'No more departures' : 'No trips today'}</span>
        </span>
      </button>
    </article>
  )
}

export function RouteBoard({ routes, clock, partial, college, partner, ...choices }: RouteBoardProps) {
  const compact = useSyncExternalStore(watchLayout, () => matchMedia('(max-width: 900px)').matches, () => true)
  const [query, setQuery] = useState('')
  const [order, setOrder] = useState('time')
  const [status, setStatus] = useState('')
  const [group, setGroup] = useState('all')
  const [routeId, setRouteId] = useState(partner?.routeId ?? '')
  const [agreement, setAgreement] = useState(partner?.agreement)
  const [showMap, setShowMap] = useState(Boolean(partner?.routeId))
  const [tripsOpen, setTripsOpen] = useState(false)
  const [editor, setEditor] = useState<EditorKind | null>(null)
  const [message, setMessage] = useState('')
  const terms = query.trim().toLowerCase().split(/\s+/)
  const results = routes.filter((route) => {
    if (status && route.status !== status) return false
    if (agreement && !partner?.access[route.id]?.some((item) => item.id === agreement.id)) return false
    const text = [route.name, route.origin, route.destination, route.college, route.operator, partner?.access[route.id]?.map((item) => item.name).join(' '), ...route.stops.map((item) => item.name)].join(' ').toLowerCase()
    return terms.every((term) => text.includes(term))
  })
  const today = results.filter((route) => route.runsToday).length
  const metrics = [
    { id: 'all', name: 'All routes', count: results.length, Icon: Route },
    { id: 'today', name: 'Running today', count: today, Icon: BusFront },
    partner ? { id: 'shared', name: 'Shared routes', count: results.filter((row) => partner.access[row.id]?.length).length, Icon: Handshake } :
      { id: 'idle', name: 'No trips today', count: results.length - today, Icon: CalendarOff },
  ]
  const filtered = results.filter((route) => group === 'shared' ? Boolean(partner?.access[route.id]?.length) :
    group === 'all' || route.runsToday === (group === 'today'))
    .sort((a, b) => compare(a, b, order))
  const index = Math.max(0, filtered.findIndex((route) => route.id === routeId))
  const current = filtered[index]

  function reset() {
    setAgreement(undefined)
    setQuery('')
    setStatus('')
    setOrder('time')
    setGroup('all')
    setRouteId('')
    setShowMap(false)
  }

  function preview(id: string) {
    setRouteId(id)
    setShowMap(compact)
    setTripsOpen(false)
    reveal('managed-preview')
  }

  function saved(name: string) {
    if (editor === 'route') {
      reset()
      setQuery(name.trim())
      setMessage(name.trim() + ' created.')
    } else if (current) {
      setRouteId(current.id)
      setTripsOpen(editor === 'trip')
      if (editor === 'trip') setGroup('all')
      setMessage(editor === 'trip' ? 'Trip scheduled on ' + current.name + '.' : name.trim() + ' added to ' + current.name + '.')
    }
  }

  return (
    <>
      <header className="hub-heading">
        <div>
          <h1>{partner ? 'Shared transport' : college ? 'College routes' : 'Managed routes'}</h1>
          <div className="service-date"><CalendarDays size={16} />{formatDate(clock.date)}
            <span>{clock.simulated && 'Demo · '}{clock.time} PKT</span><RefreshDashboard />
          </div>
        </div>
        <div className="op-buttons">{partner ? <Link href="/admin/partner/partnership">Partnerships <ChevronRight size={17} /></Link> : college ? <Link href="/admin/requests">Booking requests <ChevronRight size={17} /></Link> :
          <button onClick={() => setEditor('route')}><Plus size={17} /> Create route</button>}</div>
      </header>
      {agreement && <div className="mr-success" role="status">
        <Handshake size={18} />Shared with {agreement.name}
        <button aria-label="Show all college routes" onClick={reset}><X size={17} /></button>
      </div>}
      {partial && <p role="alert">Some setup options are unavailable. Refresh before creating a route or trip.</p>}
      {message && <div className="mr-success" role="status"><Check size={17} />{message}
        <button aria-label="Dismiss confirmation" onClick={() => setMessage('')}><X size={16} /></button>
      </div>}
      <div className="mr-content" data-map={showMap && Boolean(current)}>
        <section className="mr-metrics" aria-label="Service filters">
          {metrics.map(({ id, name, count, Icon }) => (
            <button key={id} aria-pressed={group === id} onClick={() => { setGroup(id); setRouteId(''); setShowMap(false) }}>
              <span className="metric-head"><i><Icon size={19} /></i>{name}</span><strong>{count}</strong>
            </button>
          ))}
        </section>
        <section className="finder-controls" aria-label="Route filters" id="managed-filters" tabIndex={-1}>
          <div className="finder-tools">
            <SearchField label="Search routes" placeholder={partner ? 'Route, stop or partner college' : college ? 'Search routes, stops or operators' : 'Search routes, stops or colleges'} value={query} onChange={setQuery} />
            <CustomSelect name="status" label="Route status" value={status} onValueChange={setStatus}
              options={[{ value: '', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} />
            <CustomSelect name="order" label="Sort routes" value={order} onValueChange={(value) => { setOrder(value); setRouteId('') }} options={orders} />
          </div>
        </section>
        {current ? (
          <div className="finder-body">
            <section className="finder-results" aria-label="Route results">
              {filtered.map((item) => (
                <RouteCard key={item.id} partners={partner?.access[item.id]?.map((row) => row.name)} route={item}
                  selected={item.id === current.id} preview={() => preview(item.id)} />
              ))}
            </section>
            {(!compact || showMap) && <RouteInspector key={current.id} route={current} today={clock.date} tripsOpen={tripsOpen} onTab={setTripsOpen}
              onEdit={college ? undefined : setEditor} count={filtered.length}
              back={() => { setShowMap(false); reveal('managed-filters') }}
              step={(direction) => preview(filtered[(index + direction + filtered.length) % filtered.length].id)} />}
          </div>
        ) : (
          <section className="finder-empty">
            <SearchX size={30} />
            <h2>{routes.length ? 'No matching routes' : 'No routes yet'}</h2>
            {routes.length ? <button onClick={reset}>Clear filters</button> : <p>{college ? 'Routes assigned to your college will appear here.' : 'Create your first route to add stops and schedule trips.'}</p>}
          </section>
        )}
      </div>
      {!college && editor && <RouteEditor kind={editor} route={editor === 'route' ? undefined : current} clock={clock}
        {...choices} onSaved={saved} onClose={() => setEditor(null)} />}
    </>
  )
}
