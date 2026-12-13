import { connection } from 'next/server'

import { DriverActionForm } from '@/components/driver/driver-action-form'
import { AppShell } from '@/components/layout/app-shell'
import { getDriverManifest, getDriverTrips } from '@/lib/supabase/bookings'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function DriverManifestPage() {
  await connection()
  const { profile } = await requireRole(['driver'])
  const supabase = await createClient()
  const { trips } = await getDriverTrips(supabase)
  const trip = trips[0]
  const { manifest, error } = trip ? await getDriverManifest(supabase, trip.tripId) : { manifest: [], error: null }

  return <AppShell profile={profile} activePath="/driver/manifest" title="Passenger manifest" description="Confirm approved passengers at the correct pickup stop."><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Today&apos;s manifest</h2><p className="panel-sub">{trip ? `${trip.routeName} · ${trip.serviceDate} · ${trip.departureTime}` : 'No assigned trip is available.'}</p></div><span className="badge info">{manifest.length} passengers</span></div>{error ? <div className="notice warning">The passenger manifest could not be loaded.</div> : manifest.length ? <div className="grid">{manifest.map((entry) => <article className="route-card" key={entry.bookingId}><div className="route-top"><div><p className="eyebrow">{entry.bookingCode}</p><h3 className="route-title">{entry.studentName}</h3><p className="route-org">{entry.studentNumber}</p></div><span className="badge">{entry.status.replaceAll('_', ' ')}</span></div><div className="route-meta"><span className="meta-pill">Pickup · {entry.pickupStopName}</span><span className="meta-pill">Drop-off · {entry.dropoffStopName ?? 'College destination'}</span></div><div className="actions">{entry.status === 'approved' ? <DriverActionForm action="boarded" bookingId={entry.bookingId} label="Confirm boarded" /> : null}{entry.status === 'boarded' ? <DriverActionForm action="completed" bookingId={entry.bookingId} label="Mark completed" variant="light" /> : null}<DriverActionForm action="no_show" bookingId={entry.bookingId} label="No-show" variant="danger" /></div></article>)}</div> : <div className="empty"><div className="empty-mark">□</div><h3>No approved passengers</h3><p>Only approved bookings appear on the driver manifest.</p></div>}</section></AppShell>
}
