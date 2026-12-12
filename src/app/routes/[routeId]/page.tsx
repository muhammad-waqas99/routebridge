import Link from 'next/link'
import { notFound } from 'next/navigation'

import { logout } from '@/app/actions/auth'
import { RouteMapLoader } from '@/components/maps/route-map-loader'
import { getStudentRoute } from '@/lib/supabase/routes'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

function formatTime(time: string | null) {
  if (!time) {
    return 'Not scheduled'
  }

  return new Intl.DateTimeFormat('en', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(`1970-01-01T${time}`))
}

function formatStatus(status: string) {
  return status.replaceAll('_', ' ')
}

export default async function RouteDetailsPage({ params }: PageProps<'/routes/[routeId]'>) {
  await requireRole(['student'])
  const { route, error } = await getStudentRoute((await params).routeId)

  if (!route) {
    notFound()
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <Link className="text-sm font-medium uppercase tracking-wide text-slate-500" href="/routes">
              Back to routes
            </Link>
            <h1 className="mt-2 text-2xl font-semibold text-slate-900">{route.name}</h1>
            <p className="mt-2 text-sm text-slate-600">{route.originName} to {route.destinationName}</p>
          </div>
          <form action={logout}>
            <button className="border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700" type="submit">
              Log out
            </button>
          </form>
        </header>

        {error ? <p className="mt-8 border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">{error}</p> : null}

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Route stops</p>
                <h2 className="mt-2 text-xl font-semibold text-slate-900">{route.stops.length} scheduled stops</h2>
              </div>
              <span className="border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium capitalize text-emerald-800">
                Active
              </span>
            </div>

            <ol className="mt-6 space-y-4">
              {route.stops.map((stop) => (
                <li className="flex items-start gap-4" key={stop.id}>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                    {stop.sequenceNumber}
                  </span>
                  <div className="flex flex-1 items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <p className="text-sm font-medium text-slate-900">{stop.name}</p>
                    <p className="text-sm text-slate-500">{formatTime(stop.scheduledArrivalTime)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="border border-slate-200 bg-white p-6">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Route information</p>
            <dl className="mt-5 space-y-4 text-sm">
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-3">
                <dt className="text-slate-500">College</dt>
                <dd className="text-right font-medium text-slate-900">{route.collegeName} ({route.collegeCode})</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-3">
                <dt className="text-slate-500">Operator</dt>
                <dd className="text-right font-medium text-slate-900">{route.operatorName}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-3">
                <dt className="text-slate-500">Duration</dt>
                <dd className="font-medium text-slate-900">{route.estimatedDurationMinutes} minutes</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Fare</dt>
                <dd className="font-medium text-slate-900">{route.fare === null ? 'Not specified' : route.fare}</dd>
              </div>
            </dl>
          </section>
        </div>

        <section className="mt-6 border border-slate-200 bg-white p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Route map</p>
          <h2 className="mt-2 text-xl font-semibold text-slate-900">Stops and route path</h2>
          <p className="mt-2 text-sm text-slate-600">
            Select a stop marker to view its name and scheduled arrival time.
          </p>
          <div className="mt-5">
            <RouteMapLoader stops={route.stops} />
          </div>
        </section>

        <section className="mt-6 border border-slate-200 bg-white p-6">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Today&apos;s trips</p>
          <h2 className="mt-2 text-xl font-semibold text-slate-900">Departure and seat availability</h2>
          <div className="mt-5 space-y-3">
            {route.trips.length ? (
              route.trips.map((trip) => (
                <article className="flex flex-wrap items-center justify-between gap-4 border border-slate-200 p-4" key={trip.id}>
                  <div>
                    <p className="font-medium text-slate-900">Departure {formatTime(trip.departureTime)}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {trip.vehicleName} · {trip.registrationNumber}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-sm font-medium capitalize text-slate-900">{formatStatus(trip.status)}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {trip.availableSeats === null ? 'Seat data unavailable' : `${trip.availableSeats} seats available`}
                    </p>
                  </div>
                </article>
              ))
            ) : (
              <p className="border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">No active trip is scheduled today.</p>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
