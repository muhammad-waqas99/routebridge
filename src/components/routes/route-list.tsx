'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

import { formatTime } from '@/lib/formatters'
import type { RouteListItem } from '@/lib/supabase/routes'

type RouteListProps = {
  routes: RouteListItem[]
}

export function RouteList({ routes }: RouteListProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const filteredRoutes = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()
    if (!normalizedSearch) return routes

    return routes.filter((route) =>
      [route.name, route.originName, route.destinationName, route.operatorName]
        .join(' ')
        .toLowerCase()
        .includes(normalizedSearch),
    )
  }, [routes, searchTerm])

  return (
    <div>
      <div className="panel panel-pad route-search-panel mb-2">
        <label className="field" htmlFor="route-search">
          Search approved routes
          <input className="input" id="route-search" onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search by route, stop or operator" type="search" value={searchTerm} />
        </label>
        <p className="field-hint mt-2">Routes are limited to your verified college and today&apos;s active trips.</p>
      </div>

      <div className="route-list-grid">
        {filteredRoutes.length ? filteredRoutes.map((route) => (
          <article className="panel route-card" key={route.id}>
            <div className="route-top">
              <div>
                <h2 className="route-title">{route.name}</h2>
                <p className="route-org">{route.collegeName} · {route.operatorName}</p>
              </div>
              <span className="badge success">Verified route</span>
            </div>

            <div className="route-times">
              <div className="time">{formatTime(route.nextDeparture)}<small>{route.originName}</small></div>
              <div className="time-line" />
              <div className="time">{route.estimatedDurationMinutes} min<small>{route.destinationName}</small></div>
            </div>

            <div className="route-meta">
              <span className="meta-pill">{route.availableSeats === null ? 'Seats unavailable' : `${route.availableSeats} seats available`}</span>
              <span className="meta-pill">{route.stopCount} stops</span>
              <span className="meta-pill">{route.fare === null ? 'No fare listed' : `Fare ${route.fare}`}</span>
            </div>

            <div className="route-footer">
              <span className="text-sm muted">Approval and capacity checked at booking.</span>
              <Link className="btn btn-secondary btn-small" href={`/routes/${route.id}`}>Route details <span aria-hidden="true">→</span></Link>
            </div>
          </article>
        )) : (
          <div className="panel empty">
            <div className="empty-mark">⌕</div>
            <h3>No matching routes</h3>
            <p>Try a route name, stop or operator from your verified college.</p>
          </div>
        )}
      </div>
    </div>
  )
}
