'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

import type { RouteListItem } from '@/lib/supabase/routes'

type RouteListProps = {
  routes: RouteListItem[]
}

function formatTime(time: string | null) {
  if (!time) {
    return 'No trip today'
  }

  return new Intl.DateTimeFormat('en', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(`1970-01-01T${time}`))
}

export function RouteList({ routes }: RouteListProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const filteredRoutes = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase()

    if (!normalizedSearch) {
      return routes
    }

    return routes.filter((route) =>
      [route.name, route.originName, route.destinationName, route.operatorName]
        .join(' ')
        .toLowerCase()
        .includes(normalizedSearch),
    )
  }, [routes, searchTerm])

  return (
    <div>
      <label className="block text-sm font-medium text-slate-700" htmlFor="route-search">
        Search routes
      </label>
      <input
        className="mt-2 w-full border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-slate-900"
        id="route-search"
        onChange={(event) => setSearchTerm(event.target.value)}
        placeholder="Search by route, stop or operator"
        type="search"
        value={searchTerm}
      />

      <div className="mt-6 space-y-4">
        {filteredRoutes.length ? (
          filteredRoutes.map((route) => (
            <article className="border border-slate-200 bg-white p-5" key={route.id}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{route.collegeName}</p>
                  <h2 className="mt-2 text-lg font-semibold text-slate-900">{route.name}</h2>
                  <p className="mt-2 text-sm text-slate-600">
                    {route.originName} to {route.destinationName}
                  </p>
                </div>
                <span className="border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
                  Active route
                </span>
              </div>

              <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-slate-500">Operator</dt>
                  <dd className="mt-1 font-medium text-slate-900">{route.operatorName}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Next departure</dt>
                  <dd className="mt-1 font-medium text-slate-900">{formatTime(route.nextDeparture)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Available seats</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {route.availableSeats === null ? 'Not available' : route.availableSeats}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Stops</dt>
                  <dd className="mt-1 font-medium text-slate-900">{route.stopCount}</dd>
                </div>
              </dl>

              <div className="mt-5 flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
                <p className="text-sm text-slate-600">
                  {route.estimatedDurationMinutes} minutes
                  {route.fare !== null ? ` · Fare ${route.fare}` : ''}
                </p>
                <Link className="text-sm font-medium text-slate-900 underline" href={`/routes/${route.id}`}>
                  View route details
                </Link>
              </div>
            </article>
          ))
        ) : (
          <p className="border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
            No matching active routes were found.
          </p>
        )}
      </div>
    </div>
  )
}
