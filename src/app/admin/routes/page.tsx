import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { RouteMapLoader } from '@/components/maps/route-map-loader'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function CollegeRoutesPage() {
  await connection()
  const { user, profile } = await requireRole(['college_admin'])
  const supabase = await createClient()
  const { data: account } = await supabase.from('users').select('college_id').eq('id', user.id).maybeSingle()
  const { data: routes } = account?.college_id ? await supabase.from('routes').select('id, name, origin_name, destination_name, status, estimated_duration_minutes, geometry, stops(id, name, sequence_number, latitude, longitude, scheduled_arrival_time)').eq('college_id', account.college_id).order('name') : { data: [] }

  return <AppShell profile={profile} activePath="/admin/routes" title="Routes" description="Inspect college routes, stop sequences and approved map geometry."><div className="grid">{routes?.length ? routes.map((route) => <section className="panel panel-pad" key={route.id}><div className="panel-head"><div><h2 className="panel-title">{route.name}</h2><p className="panel-sub">{route.origin_name} → {route.destination_name} · {route.status}</p></div><span className="badge success">College route</span></div><RouteMapLoader stops={(route.stops ?? []).map((stop) => ({ id: stop.id, name: stop.name, sequenceNumber: stop.sequence_number, latitude: stop.latitude, longitude: stop.longitude, scheduledArrivalTime: stop.scheduled_arrival_time }))} geometry={(route as { geometry?: Array<[number, number]> }).geometry ?? []} /></section>) : <div className="panel empty"><h3>No college routes available</h3><p>Verified routes will appear after an operator schedules them.</p></div>}</div></AppShell>
}
