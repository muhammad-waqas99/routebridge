import { connection } from 'next/server'

import { createPublicTransportRoute, createPublicTransportStop, updatePublicTransportRouteStatus } from '@/app/actions/operations'
import { NotificationList } from '@/components/notifications/notification-list'
import { AppShell } from '@/components/layout/app-shell'
import { CustomSelect } from '@/components/ui/custom-select'
import { getNotifications } from '@/lib/supabase/operations'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function PublicTransportAdminPage() {
  await connection()
  const { profile } = await requireRole(['public_transport_admin'])
  const supabase = await createClient()
  const [{ data: routes }, { data: stops }, notificationsResult] = await Promise.all([
    supabase.from('public_transport_routes').select('id, name, provider_name, mode, fare_min, fare_max, status, service_notes, crowd_level, safety_notes, transfer_count, average_wait_minutes').order('name'),
    supabase.from('public_transport_stops').select('id, route_id, name, sequence_number, estimated_arrival_time, walking_distance_minutes').order('sequence_number'),
    getNotifications(supabase),
  ])
  return (
    <AppShell profile={profile} activePath="/admin/public-transport" title="Public transport admin" description="Maintain verified information-only public transport routes and stops.">
      <section className="panel panel-pad public-route-form-section"><form action={createPublicTransportRoute} className="public-route-form"><div className="panel-head"><div><h2 className="panel-title">Add public route</h2><p className="panel-sub">Public transport is information-only; no ticket purchase is offered.</p></div></div><div className="form-grid public-route-fields"><input className="input" name="name" placeholder="Route name" required /><input className="input" name="providerName" placeholder="Provider" required /><input className="input" name="mode" placeholder="Mode" required /><input className="input" name="fareMin" placeholder="Minimum fare" required type="number" /><input className="input" name="fareMax" placeholder="Maximum fare" required type="number" /><CustomSelect name="crowdLevel" defaultValue="unknown" options={[{ value: 'unknown', label: 'Crowd unknown' }, { value: 'low', label: 'Low crowd' }, { value: 'medium', label: 'Medium crowd' }, { value: 'high', label: 'High crowd' }]} /><input className="input" name="transferCount" placeholder="Transfers" type="number" min="0" /><input className="input" name="averageWaitMinutes" placeholder="Average wait minutes" type="number" min="0" /><input className="input" name="serviceNotes" placeholder="Service notes" /><input className="input" name="safetyNotes" placeholder="Safety notes" /></div><button className="btn btn-primary public-form-submit" type="submit">Save public route</button></form></section>
      <section className="panel panel-pad public-route-list-section"><div className="panel-head"><div><h2 className="panel-title">Public transport routes and stops</h2><p className="panel-sub">Maintain route, schedule, fare, walking and safety information.</p></div></div><div className="grid public-route-list">{(routes ?? []).map((route) => <article className="route-card public-route-card" key={route.id}><div className="route-top"><div><h3 className="route-title">{route.name}</h3><p className="route-org">{route.provider_name} · {route.mode} · Fare {route.fare_min}-{route.fare_max}</p></div><form action={updatePublicTransportRouteStatus} className="actions route-status-form"><input name="routeId" type="hidden" value={route.id} /><CustomSelect name="status" defaultValue={route.status} className="compact-select" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} /><button className="btn btn-secondary btn-small" type="submit">Update</button></form></div><div className="route-meta"><span className="meta-pill">Crowd {route.crowd_level}</span><span className="meta-pill">{route.transfer_count} transfer(s)</span><span className="meta-pill">{route.average_wait_minutes} min wait</span></div><p className="timeline-desc public-route-description">{route.service_notes} {route.safety_notes ? `Safety: ${route.safety_notes}` : ''}</p><div className="divider public-route-divider" /><div className="grid public-stop-list">{(stops ?? []).filter((stop) => stop.route_id === route.id).map((stop) => <div className="keyval" key={stop.id}><span>{stop.sequence_number}. {stop.name}</span><b>{stop.estimated_arrival_time ? `ETA ${stop.estimated_arrival_time}` : 'ETA unavailable'}{stop.walking_distance_minutes !== null ? ` · walk ${stop.walking_distance_minutes} min` : ''}</b></div>)}</div><form action={createPublicTransportStop} className="form-grid three-fields public-stop-form"><input name="routeId" type="hidden" value={route.id} /><input className="input" name="name" placeholder="Stop name" required /><input className="input" name="sequenceNumber" placeholder="Sequence" required type="number" /><input className="input" name="estimatedArrivalTime" placeholder="ETA HH:MM" /><input className="input" name="walkingDistanceMinutes" placeholder="Walk minutes" type="number" min="0" /><input className="input" name="latitude" placeholder="Latitude" type="number" step="any" /><input className="input" name="longitude" placeholder="Longitude" type="number" step="any" /><button className="btn btn-secondary" type="submit">Add stop</button></form></article>)}</div></section>
      <NotificationList notifications={notificationsResult.notifications} />
    </AppShell>
  )
}
