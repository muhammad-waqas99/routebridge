'use client'

import { memo, useState } from 'react'
import Link from 'next/link'
import {
  Armchair,
  ArrowUpRight,
  BusFront,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPinned,
  Ticket,
} from 'lucide-react'
import { StopSchedule } from './stop-schedule'
import { RouteMapLoader } from '@/components/maps/route-map-loader'
import { CustomSelect } from '@/components/ui/custom-select'
import type { RouteListItem } from '@/lib/supabase/routes'
import { formatTime } from '@/lib/formatters'

const ExplorerMap = memo(RouteMapLoader)

type Metric = 'seats' | 'minutes'

type ExplorerProps = {
  routes: RouteListItem[]
  bookings: number
  pending?: string
  active: boolean
  error: string | null
}

type ComparisonProps = {
  routes: RouteListItem[]
  selected: RouteListItem
  metric: Metric
  onMetricChange: (value: Metric) => void
  onSelect: (route: RouteListItem) => void
}

function RouteComparison({ routes, selected, onSelect, metric, onMetricChange }: ComparisonProps) {
  const seats = metric === 'seats'
  const values = routes.map((route) => (seats ? route.availableSeats : route.estimatedDurationMinutes))
  const max = Math.max(1, ...values.map((value) => value ?? 0))
  const [hover, setHover] = useState('')
  const focus = routes.find((route) => route.id === hover) ?? selected
  const value = values[routes.indexOf(focus)]
  return (
    <section id="compare-routes" className="hub-panel compare-routes">
      <div className="hub-row">
        <h2>Compare routes</h2>
        <div className="choice-pills" role="group" aria-label="Comparison metric">
          <button type="button" aria-pressed={seats} onClick={() => onMetricChange('seats')}>
            Seats
          </button>
          <button type="button" aria-pressed={!seats} onClick={() => onMetricChange('minutes')}>
            Time
          </button>
        </div>
      </div>
      <div className="compare-readout">
        <strong>{value ?? '—'}</strong>
        <span>
          {seats
            ? value == null
              ? focus.nextDeparture
                ? 'Seats not reported'
                : 'No departure today'
              : 'available seats'
            : 'minutes'}
          <small>{focus.name}</small>
        </span>
      </div>
      <div className="compare-chart" onMouseLeave={() => setHover('')}>
        {routes.map((route, i) => {
          const amount = values[i]
          return (
            <button
              type="button"
              key={route.id}
              aria-pressed={route.id === selected.id}
              aria-label={
                route.name +
                ', ' +
                (amount === null ? 'unavailable' : amount + (seats ? ' seats' : ' minutes'))
              }
              onMouseEnter={() => setHover(route.id)}
              onFocus={() => setHover(route.id)}
              onBlur={() => setHover('')}
              onClick={() => {
                setHover('')
                onSelect(route)
              }}
            >
              <strong>{amount ?? '—'}</strong>
              <span>
                <i style={{ height: ((amount ?? 0) / max) * 100 + '%' }} />
              </span>
              <small>R{String(i + 1).padStart(2, '0')}</small>
            </button>
          )
        })}
      </div>
      <p>
        {seats && values.includes(null)
          ? 'A dash means seat data is unavailable.'
          : 'Choose a bar to see the route and stops.'}
      </p>
    </section>
  )
}

export function RouteExplorer({ routes, bookings, pending, active, error }: ExplorerProps) {
  const [metric, setMetric] = useState<Metric>('minutes')
  const [list, setList] = useState(false)
  const [routeId, setRouteId] = useState('')
  const route = routes.find((item) => item.id === routeId) ?? routes[0]
  const index = routes.indexOf(route)
  const total = route?.totalSeats
  const available = route?.availableSeats
  const bookingLabel = active
    ? 'Active booking'
    : pending === 'waitlisted'
      ? 'On the waitlist'
      : pending
        ? 'Awaiting approval'
        : 'No pending requests'
  function selectRoute(item: RouteListItem) {
    setRouteId(item.id)
  }
  function cycle(step: number) {
    selectRoute(routes[(index + step + routes.length) % routes.length])
  }
  return (
    <>
      <section className="hub-metrics" aria-label="Travel overview">
        {/* Next departure */}
        <a href="#selected-route" onClick={() => setList(true)}>
          <span className="metric-head">
            <i>
              <Clock3 size={20} />
            </i>
            Route departure
            <ArrowUpRight size={18} />
          </span>
          <strong>{route?.nextDeparture ? formatTime(route.nextDeparture) : '—'}</strong>
          <small>{route?.nextDeparture ? route.name : 'No remaining departure today'}</small>
        </a>
        {/* Seats */}
        <a href={route ? '#compare-routes' : '/routes'} onClick={() => setMetric('seats')}>
          <span className="metric-head">
            <i>
              <Armchair size={20} />
            </i>
            Available seats
            <ArrowUpRight size={18} />
          </span>
          <strong>
            {available ?? '—'}
            {total != null && <span> / {total}</span>}
          </strong>
          {available != null && total ? (
            <span className="seat-fill" aria-hidden="true">
              <i style={{ width: Math.min(100, (100 * available) / total) + '%' }} />
            </span>
          ) : (
            <small>{route?.nextDeparture ? 'Availability not reported' : 'No departure today'}</small>
          )}
        </a>
        <a href="#my-bookings">
          <span className="metric-head">
            <i>
              <Ticket size={20} />
            </i>
            Recent bookings
            <ArrowUpRight size={18} />
          </span>
          <strong>{bookings}</strong>
          <small>{bookingLabel}</small>
        </a>
      </section>
      {route ? (
        <div className="hub-grid">
          <section
            id="selected-route"
            className="hub-panel route-preview"
            aria-label="Explore approved routes"
          >
            <div className="hub-row">
              <h2>
                <MapPinned size={20} />
                Route explorer
              </h2>
              <div className="choice-pills" role="group" aria-label="Route view">
                <button type="button" aria-pressed={!list} onClick={() => setList(false)}>
                  Map
                </button>
                <button type="button" aria-pressed={list} onClick={() => setList(true)}>
                  Stop times
                </button>
              </div>
            </div>
            <div className="route-selection">
              <CustomSelect
                label="Select route"
                name="Routes"
                value={route.id}
                onValueChange={setRouteId}
                options={routes.map((item, i) => ({
                  value: item.id,
                  label: 'R' + String(i + 1).padStart(2, '0') + ' · ' + item.name,
                }))}
              />
              <button
                type="button"
                disabled={routes.length < 2}
                aria-label="Previous route"
                onClick={() => cycle(-1)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                disabled={routes.length < 2}
                aria-label="Next route"
                onClick={() => cycle(1)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
            <div className="route-window">
              {list ? (
                <StopSchedule key={route.id} stops={route.stops} />
              ) : (
                <ExplorerMap fitContainer key={route.id} stops={route.stops} geometry={route.geometry} />
              )}
            </div>
            <div className="route-points" aria-live="polite">
              <span>{route.originName}</span>
              <span>{route.destinationName}</span>
            </div>
            <div className="hub-row route-footer-row">
              <span>
                <BusFront size={17} />
                {route.estimatedDurationMinutes} min · {route.stopCount} stops
              </span>
              <Link href={'/routes/' + route.id}>
                Route details <ArrowUpRight size={16} />
              </Link>
            </div>
          </section>
          <RouteComparison
            metric={metric}
            onMetricChange={setMetric}
            routes={routes}
            selected={route}
            onSelect={selectRoute}
          />
        </div>
      ) : (
        <section id="selected-route" className="hub-panel hub-empty">
          <h2>{error ?? 'No approved routes yet'}</h2>
          <Link href="/routes">Find a route</Link>
        </section>
      )}
    </>
  )
}
