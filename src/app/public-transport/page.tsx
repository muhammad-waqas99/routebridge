import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { formatTime } from '@/lib/formatters'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function PublicTransportPage() {
  await connection()
  const { profile } = await requireRole(['student', 'parent_guardian', 'operator', 'driver', 'college_admin', 'partner_admin', 'public_transport_admin', 'super_admin'])
  const supabase = await createClient()
  const [{ data: routes }, { data: stops }] = await Promise.all([supabase.from('public_transport_routes').select('id, name, provider_name, mode, fare_min, fare_max, service_notes, crowd_level, safety_notes, transfer_count, average_wait_minutes').eq('status', 'active').order('name'), supabase.from('public_transport_stops').select('id, route_id, name, sequence_number, estimated_arrival_time, walking_distance_minutes').order('sequence_number')])

  return <AppShell profile={profile} activePath="/public-transport" title="Public transport" description="Information-only alternatives for planning after a missed college shuttle."><div className="public-hero"><div><div className="eyebrow">INFORMATION ONLY</div><h2>Plan a public transport fallback</h2><p>RouteBridge does not sell tickets or provide live public transport tracking.</p></div><span className="badge">No ticket purchase</span></div><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Verified public services</h2><p className="panel-sub">Use fare, crowd, walking and safety information to compare options.</p></div><span className="badge info">{routes?.length ?? 0} services</span></div>{routes?.length ? <div className="grid">{routes.map((route) => <article className="route-card" key={route.id}><div className="route-top"><div><h3 className="route-title">{route.name}</h3><p className="route-org">{route.provider_name} · {route.mode}</p></div><span className="badge info">Public information</span></div><div className="route-meta"><span className="meta-pill">Fare {route.fare_min}–{route.fare_max}</span><span className="meta-pill">{route.transfer_count} transfers</span><span className="meta-pill">{route.average_wait_minutes} min wait</span><span className="meta-pill">Crowd {route.crowd_level}</span></div><p className="timeline-desc">{route.service_notes}</p>{route.safety_notes ? <div className="notice success">Safety: {route.safety_notes}</div> : null}<div className="divider" />{(stops ?? []).filter((stop) => stop.route_id === route.id).map((stop) => <div className="keyval" key={stop.id}><span>{stop.sequence_number}. {stop.name}</span><b>{stop.estimated_arrival_time ? formatTime(stop.estimated_arrival_time) : 'ETA unavailable'}{stop.walking_distance_minutes !== null ? ` · walk ${stop.walking_distance_minutes} min` : ''}</b></div>)}</article>)}</div> : <div className="empty"><h3>No public transport information</h3><p>Verified public services will appear here when published by the transport admin.</p></div>}</section></AppShell>
}
