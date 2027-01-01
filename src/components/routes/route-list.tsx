'use client'

import { useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Armchair,
  BusFront,
  Clock3,
  MapPinned,
  SearchX,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { formatTime } from '@/lib/formatters'
import type { RouteListItem } from '@/lib/supabase/routes'
import { CustomSelect } from '@/components/ui/custom-select'
import { SearchField } from '@/components/ui/search-field'
import { RoutePreview } from './route-preview'

const orders = [
  { value: 'departure', label: 'Earliest departure' },
  { value: 'duration', label: 'Shortest ride' },
  { value: 'fare', label: 'Lowest fare' },
  { value: 'capacity', label: 'Most seats' },
]

function compareRoutes(a: RouteListItem, b: RouteListItem, sort: string) {
  if (sort === 'duration') return a.estimatedDurationMinutes - b.estimatedDurationMinutes
  if (sort === 'capacity') return (b.availableSeats ?? -1) - (a.availableSeats ?? -1)
  if (sort === 'fare') return (a.fare ?? Number.MAX_VALUE) - (b.fare ?? Number.MAX_VALUE)
  return (a.nextDeparture ?? '99').localeCompare(b.nextDeparture ?? '99')
}

function choices(routes: RouteListItem[], key: 'operatorName' | 'destinationName', label: string) {
  const values = Array.from(new Set(routes.map((route) => route[key]).filter(Boolean))).sort()
  return [{ value: '', label }, ...values.map((value) => ({ value, label: value }))]
}

function seatLabel(route: RouteListItem) {
  if (!route.nextDeparture) return 'No departures'
  if (route.availableSeats == null) return 'Seats unknown'
  if (route.availableSeats === 0) return 'Full'
  return route.availableSeats === 1 ? '1 seat left' : route.availableSeats + ' seats left'
}

export function RouteList({ routes }: { routes: RouteListItem[] }) {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('departure')
  const [available, setAvailable] = useState(false)
  const [operator, setOperator] = useState('')
  const [destination, setDestination] = useState('')
  const [duration, setDuration] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [selectedId, setSelectedId] = useState('')
  const filters = [operator, destination, duration].filter(Boolean).length
  const filtered = useMemo(() => {
    const terms = search.toLowerCase().trim().split(/\s+/)
    return routes
      .filter((route) => {
        if (available && (!route.nextDeparture || !route.availableSeats)) return false
        if (duration && route.estimatedDurationMinutes > Number(duration)) return false
        if (operator && route.operatorName !== operator) return false
        if (destination && route.destinationName !== destination) return false
        const text = [
          route.name,
          route.originName,
          route.destinationName,
          route.operatorName,
          ...route.stops.map((stop) => stop.name),
        ]
          .join(' ')
          .toLowerCase()
        return terms.every((term) => text.includes(term))
      })
      .sort((a, b) => compareRoutes(a, b, sort))
  }, [routes, search, available, sort, duration, operator, destination])
  const selected = filtered.find((route) => route.id === selectedId) ?? filtered[0]
  function reset() {
    setSearch('')
    setAvailable(false)
    setOperator('')
    setDestination('')
    setDuration('')
    setSelectedId('')
    setSort('departure')
  }
  function preview(route: RouteListItem) {
    setSelectedId(route.id)
    if (window.matchMedia('(max-width: 900px)').matches) {
      const panel = document.getElementById('route-preview')
      panel?.focus({ preventScroll: true })
      panel?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    }
  }

  return (
    <>
      <section className="finder-controls" aria-label="Search and filter routes">
        <div className="finder-tools">
          <SearchField
            id="route-search"
            label="Search approved routes"
            placeholder="Route, stop or operator"
            value={search}
            onChange={setSearch}
          />
          <button
            type="button"
            className="filter-button"
            aria-expanded={showFilters}
            aria-controls="route-filters"
            onClick={() => setShowFilters(!showFilters)}
          >
            <SlidersHorizontal size={17} />
            Filters{filters > 0 && <b>{filters}</b>}
          </button>
          <button
            type="button"
            className="seat-toggle"
            aria-pressed={available}
            onClick={() => setAvailable(!available)}
          >
            <Armchair size={17} />
            Seats available
            <i />
          </button>
        </div>
        <div id="route-filters" hidden={!showFilters}>
          <div className="filter-fields">
            <div>
              Operator
              <CustomSelect
                name="operator"
                label="Operator"
                value={operator}
                onValueChange={setOperator}
                options={choices(routes, 'operatorName', 'All operators')}
              />
            </div>
            <div>
              Destination
              <CustomSelect
                name="destination"
                label="Destination"
                value={destination}
                onValueChange={setDestination}
                options={choices(routes, 'destinationName', 'All destinations')}
              />
            </div>
            <div>
              Ride duration
              <CustomSelect
                name="duration"
                label="Ride duration"
                value={duration}
                onValueChange={setDuration}
                options={[
                  { value: '', label: 'Any duration' },
                  ...[20, 30, 45, 60].map((n) => ({ value: String(n), label: 'Up to ' + n + ' min' })),
                ]}
              />
            </div>
            <button type="button" onClick={reset}>
              Reset all
            </button>
          </div>
        </div>
        {!showFilters && filters > 0 && (
          <div className="filter-tags">
            {operator && (
              <button onClick={() => setOperator('')}>
                {operator}
                <X size={14} />
              </button>
            )}
            {destination && (
              <button onClick={() => setDestination('')}>
                {destination}
                <X size={14} />
              </button>
            )}
            {duration && (
              <button onClick={() => setDuration('')}>
                Up to {duration} min
                <X size={14} />
              </button>
            )}
          </div>
        )}
      </section>

      <div className="finder-body">
        <section className="finder-results" id="route-results" aria-label="Approved routes">
          <div className="result-heading">
            <h2 role="status">
              {filtered.length} of {routes.length} routes
            </h2>
            <CustomSelect
              name="order"
              label="Route order"
              value={sort}
              onValueChange={setSort}
              options={orders}
            />
          </div>
          {filtered.map((route) => (
            <article className="finder-card" key={route.id} data-selected={selected.id === route.id}>
              <button
                type="button"
                className="card-preview"
                aria-controls="route-preview"
                aria-pressed={selected.id === route.id}
                onClick={() => preview(route)}
              >
                <span className="route-name">
                  <i>
                    <BusFront size={20} />
                  </i>
                  <strong>{route.name}</strong>
                  <MapPinned size={19} />
                </span>
                <span className="station-pair">
                  <span>{route.originName}</span>
                  <span>{route.destinationName}</span>
                </span>
                <span className="ride-stats">
                  <span>
                    <Clock3 size={15} />
                    {route.nextDeparture ? formatTime(route.nextDeparture) : '—'}
                  </span>
                  <span>{route.estimatedDurationMinutes} min</span>
                  <span>{route.fare === null ? 'No fare listed' : 'Fare ' + route.fare}</span>
                </span>
              </button>
              <div className="card-links">
                <span data-available={Boolean(route.nextDeparture && route.availableSeats)}>
                  {seatLabel(route)}
                </span>
                <Link href={'/routes/' + route.id}>
                  Route details <ArrowUpRight size={16} />
                </Link>
              </div>
            </article>
          ))}
        </section>
        {selected ? (
          <section className="finder-preview" tabIndex={-1} id="route-preview" aria-label="Selected route">
            <RoutePreview route={selected} key={selected.id} />
          </section>
        ) : (
          <section className="finder-empty" role="status">
            <SearchX size={32} />
            <h2>{routes.length ? 'No matching routes' : 'No approved routes yet'}</h2>
            {routes.length > 0 && (
              <>
                <p>Try another stop or remove a filter.</p>
                <button onClick={reset}>Clear filters</button>
              </>
            )}
          </section>
        )}
      </div>
    </>
  )
}
