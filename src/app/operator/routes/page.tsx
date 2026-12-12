import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatTime } from '@/lib/formatters'

export const instant = false

export default async function OperatorRoutesPage() {
  await connection()
  const { profile } = await requireRole(['operator'])
  const supabase = await createClient()
  const { data: operator } = await supabase.from('operators').select('id').eq('owner_user_id', profile.id).maybeSingle()
  const { data: routes } = operator ? await supabase.from('routes').select('id, name, origin_name, destination_name, status, estimated_duration_minutes, fare, colleges(name), stops(id), trips(departure_time, status, service_date)').eq('operator_id', operator.id).order('name') : { data: [] }

  return <AppShell profile={profile} activePath="/operator/routes" title="Routes" description="Review verified route geometry, stops, schedules and current availability."><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Managed routes</h2><p className="panel-sub">Routes remain scoped to your operator account.</p></div><span className="badge info">{routes?.length ?? 0} routes</span></div>{routes?.length ? <div className="grid">{routes.map((route) => { const college = Array.isArray(route.colleges) ? route.colleges[0] : route.colleges; const nextTrip = Array.isArray(route.trips) ? route.trips.find((trip) => ['scheduled', 'boarding', 'in_progress'].includes(trip.status)) : null; return <article className="route-card" key={route.id}><div className="route-top"><div><h3 className="route-title">{route.name}</h3><p className="route-org">{college?.name ?? 'College'} · {route.origin_name} → {route.destination_name}</p></div><span className={`badge ${route.status === 'active' ? 'success' : 'danger'}`}>{route.status}</span></div><div className="route-times"><div className="time">{formatTime(nextTrip?.departure_time)}<small>{route.origin_name}</small></div><div className="time-line" /><div className="time">{route.estimated_duration_minutes} min<small>{route.destination_name}</small></div></div><div className="route-meta"><span className="meta-pill">{Array.isArray(route.stops) ? route.stops.length : 0} stops</span><span className="meta-pill">Fare {route.fare ?? 'Not listed'}</span><span className="meta-pill">{nextTrip?.status ?? 'No active trip'}</span></div></article> })}</div> : <div className="empty"><div className="empty-mark">⌁</div><h3>No managed routes</h3><p>Create a route from the operations dashboard.</p></div>}</section></AppShell>
}
