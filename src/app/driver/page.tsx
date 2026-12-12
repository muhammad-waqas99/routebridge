import { DriverActionForm } from '@/components/driver/driver-action-form'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { AppShell } from '@/components/layout/app-shell'
import { updateTripProgressAction } from '@/app/actions/operations'
import { getDriverManifest, getDriverTrips } from '@/lib/supabase/bookings'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

function formatStatus(status: string) {
  return status.replaceAll('_', ' ')
}

function formatTime(time: string) {
  return new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(new Date(`1970-01-01T${time}`))
}

export default async function DriverPage() {
  const { profile } = await requireRole(['driver'])
  const supabase = await createClient()
  const { trips, error } = await getDriverTrips(supabase)
  const { data: progressRows } = trips.length
    ? await supabase.from('trip_progress').select('trip_id, current_stop_id, progress_percent, simulated_latitude, simulated_longitude, delay_minutes').in('trip_id', trips.map((trip) => trip.tripId))
    : { data: [] }
  const { data: driverTripRows } = trips.length
    ? await supabase.from('trips').select('id, route_id').in('id', trips.map((trip) => trip.tripId))
    : { data: [] }
  const routeIds = (driverTripRows ?? []).map((trip) => trip.route_id)
  const { data: stopRows } = routeIds.length
    ? await supabase.from('stops').select('id, route_id, name, sequence_number').in('route_id', routeIds)
    : { data: [] }
  const manifests = await Promise.all(trips.map(async (trip) => [trip.tripId, await getDriverManifest(supabase, trip.tripId)] as const))
  const manifestByTripId = new Map(manifests.map(([tripId, result]) => [tripId, result]))

  return (
    <AppShell profile={profile} activePath="/driver" title="Driver dashboard" description="Manage assigned trips, passenger boarding and drop-off status.">
        {error ? (
          <p className="mt-8 border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">Assigned trips could not be loaded.</p>
        ) : (
          <div className="mt-8 space-y-6">
            {trips.length ? trips.map((trip) => {
              const manifestResult = manifestByTripId.get(trip.tripId)
              const manifest = manifestResult?.manifest ?? []
              const progress = (progressRows ?? []).find((row) => row.trip_id === trip.tripId)

              return (
                <section className="border border-slate-200 bg-white p-6" key={trip.tripId}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Assigned trip</p>
                      <h2 className="mt-2 text-xl font-semibold text-slate-900">{trip.routeName}</h2>
                      <p className="mt-2 text-sm text-slate-600">{trip.originName} to {trip.destinationName} · Departure {formatTime(trip.departureTime)}</p>
                      <p className="mt-1 text-sm text-slate-600">{trip.vehicleName} · {trip.registrationNumber}</p>
                    </div>
                    <span className="border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium capitalize text-emerald-800">{formatStatus(trip.status)}</span>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {trip.status === 'scheduled' ? <DriverActionForm action="start" label="Start trip and boarding" tripId={trip.tripId} /> : null}
                    {trip.status === 'boarding' || trip.status === 'in_progress' ? <DriverActionForm action="complete" label="Complete trip" tripId={trip.tripId} variant="light" /> : null}
                  </div>

                  <form action={updateTripProgressAction} className="mt-4 border-t border-slate-200 pt-4">
                    <input name="tripId" type="hidden" value={trip.tripId} />
                    <p className="text-sm font-medium text-slate-900">Simulated trip progress</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-4">
                      <select className="border border-slate-300 px-2 py-1 text-sm" name="stopId" defaultValue={progress?.current_stop_id ?? ''}><option value="">Current stop</option>{(stopRows ?? []).filter((stop) => stop.route_id === driverTripRows?.find((row) => row.id === trip.tripId)?.route_id).map((stop) => <option key={stop.id} value={stop.id}>{stop.sequence_number}. {stop.name}</option>)}</select>
                      <input className="border border-slate-300 px-2 py-1 text-sm" name="progressPercent" defaultValue={progress?.progress_percent ?? 0} min="0" max="100" type="number" />
                      <input className="border border-slate-300 px-2 py-1 text-sm" name="delayMinutes" defaultValue={progress?.delay_minutes ?? 0} min="0" type="number" />
                      <button className="border border-slate-300 px-3 py-1 text-sm" type="submit">Update progress</button>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">Progress {progress?.progress_percent ?? 0}% · Delay {progress?.delay_minutes ?? 0} minutes · Location is simulated only.</p>
                  </form>

                  <div className="mt-6 border-t border-slate-200 pt-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-3">
                      <div>
                        <h3 className="font-medium text-slate-900">Passenger manifest</h3>
                        <p className="mt-1 text-sm text-slate-600">Approved passengers appear here for boarding and drop-off updates.</p>
                      </div>
                      <p className="text-sm font-medium text-slate-900">{manifest.length} passenger(s)</p>
                    </div>
                    <div className="mt-4 space-y-3">
                      {manifest.length ? manifest.map((entry) => (
                        <article className="border border-slate-200 p-4" key={entry.bookingId}>
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                              <p className="font-medium text-slate-900">{entry.studentName}</p>
                              <p className="mt-1 text-sm text-slate-600">{entry.studentNumber} · {entry.bookingCode}</p>
                              <p className="mt-1 text-sm text-slate-600">Pickup: {entry.pickupStopName}{entry.dropoffStopName ? ` · Drop-off: ${entry.dropoffStopName}` : ''}</p>
                            </div>
                            <span className="border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium capitalize text-slate-700">{formatStatus(entry.status)}</span>
                          </div>
                          {entry.status === 'approved' && (trip.status === 'boarding' || trip.status === 'in_progress') ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                              <DriverActionForm action="boarded" bookingId={entry.bookingId} label="Mark boarded" />
                              <DriverActionForm action="no_show" bookingId={entry.bookingId} label="Mark no-show" variant="danger" />
                            </div>
                          ) : null}
                          {entry.status === 'boarded' && (trip.status === 'boarding' || trip.status === 'in_progress' || trip.status === 'completed') ? (
                            <div className="mt-3">
                              <DriverActionForm action="completed" bookingId={entry.bookingId} label="Mark dropped off" />
                            </div>
                          ) : null}
                        </article>
                      )) : (
                        <p className="border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">No approved passengers are on this manifest.</p>
                      )}
                    </div>
                  </div>
                  <IncidentReportForm tripId={trip.tripId} />
                </section>
              )
            }) : (
              <p className="border border-slate-200 bg-white p-5 text-sm text-slate-600">No assigned trips are available.</p>
            )}
          </div>
        )}
    </AppShell>
  )
}
