import { OperationForm } from '@/components/ui/operation-form'
import { connection } from 'next/server'

import { DriverActionForm } from '@/components/driver/driver-action-form'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { AppShell } from '@/components/layout/app-shell'
import { CustomSelect } from '@/components/ui/custom-select'
import { updateTripProgressAction } from '@/app/actions/operations'
import { getDriverManifest, getDriverTrips } from '@/lib/supabase/bookings'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDate, formatTime } from '@/lib/formatters'

export const instant = false

function formatStatus(status: string) {
  return status.replaceAll('_', ' ')
}
export default async function DriverPage() {
  await connection()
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
          <p className="notice warning">Assigned trips could not be loaded.</p>
        ) : (
          <div className="grid">
            {trips.length ? trips.map((trip) => {
              const manifestResult = manifestByTripId.get(trip.tripId)
              const manifest = manifestResult?.manifest ?? []
              const progress = (progressRows ?? []).find((row) => row.trip_id === trip.tripId)

              return (
                <section className="panel panel-pad" key={trip.tripId}>
                  <div className="route-top">
                    <div>
                      <p className="eyebrow">Assigned trip</p>
                      <h2 className="route-title">{trip.routeName}</h2>
                      <p className="route-org">{trip.originName} to {trip.destinationName} · {formatDate(trip.serviceDate)} · Departure {formatTime(trip.departureTime)}</p>
                      <p className="route-org">{trip.vehicleName} · {trip.registrationNumber}</p>
                    </div>
                    <span className="badge success capitalize">{formatStatus(trip.status)}</span>
                  </div>

                  <div className="actions">
                    {trip.status === 'scheduled' ? <DriverActionForm action="start" label="Start trip and boarding" tripId={trip.tripId} /> : null}
                    {trip.status === 'boarding' || trip.status === 'in_progress' ? <DriverActionForm action="complete" label="Complete trip" tripId={trip.tripId} variant="light" /> : null}
                  </div>

                  <OperationForm action={updateTripProgressAction} className="divider-form">
                    <input name="tripId" type="hidden" value={trip.tripId} />
                    <p className="panel-title">Simulated trip progress</p>
                    <div className="form-grid three-fields">
                      <CustomSelect name="stopId" defaultValue={progress?.current_stop_id ?? ''} options={(stopRows ?? []).filter((stop) => stop.route_id === driverTripRows?.find((row) => row.id === trip.tripId)?.route_id).map((stop) => ({ value: stop.id, label: stop.sequence_number + '. ' + stop.name }))} placeholder="Current stop" />
                      <input className="input" aria-label="Trip progress percent" name="progressPercent" defaultValue={progress?.progress_percent ?? 0} min="0" max="100" type="number" />
                      <input className="input" aria-label="Delay in minutes" name="delayMinutes" defaultValue={progress?.delay_minutes ?? 0} min="0" type="number" />
                      <button className="btn btn-secondary" type="submit">Update progress</button>
                    </div>
                    <p className="field-hint">Progress {progress?.progress_percent ?? 0}% · Delay {progress?.delay_minutes ?? 0} minutes · Location is simulated only.</p>
                  </OperationForm>

                  <div className="divider-form">
                    <div className="panel-head">
                      <div>
                        <h3 className="panel-title">Passenger manifest</h3>
                        <p className="panel-sub">Approved passengers appear here for boarding and drop-off updates.</p>
                      </div>
                      <span className="badge info">{manifest.length} passenger(s)</span>
                    </div>
                    <div className="grid">
                      {manifest.length ? manifest.map((entry) => (
                        <article className="route-card" key={entry.bookingId}>
                          <div className="route-top">
                            <div>
                              <p className="route-title">{entry.studentName}</p>
                              <p className="route-org">{entry.studentNumber} · {entry.bookingCode}</p>
                              <p className="route-org">Pickup: {entry.pickupStopName}{entry.dropoffStopName ? ` · Drop-off: ${entry.dropoffStopName}` : ''}</p>
                            </div>
                            <span className="badge capitalize">{formatStatus(entry.status)}</span>
                          </div>
                          {entry.status === 'approved' && (trip.status === 'boarding' || trip.status === 'in_progress') ? (
                            <div className="actions">
                              <DriverActionForm action="boarded" bookingId={entry.bookingId} label="Mark boarded" />
                              <DriverActionForm action="no_show" bookingId={entry.bookingId} label="Mark no-show" variant="danger" />
                            </div>
                          ) : null}
                          {entry.status === 'boarded' && (trip.status === 'boarding' || trip.status === 'in_progress' || trip.status === 'completed') ? (
                            <div className="actions">
                              <DriverActionForm action="completed" bookingId={entry.bookingId} label="Mark dropped off" />
                            </div>
                          ) : null}
                        </article>
                      )) : (
                        <div className="empty"><h3>No approved passengers</h3><p>No approved passengers are on this manifest.</p></div>
                      )}
                    </div>
                  </div>
                  <IncidentReportForm tripId={trip.tripId} />
                </section>
              )
            }) : (
              <div className="panel empty">
                <div className="empty-mark">◷</div>
                <h3>No assigned trips</h3>
                <p>No assigned trips are available right now.</p>
              </div>
            )}
          </div>
        )}
    </AppShell>
  )
}
