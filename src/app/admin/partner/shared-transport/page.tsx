import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function SharedTransportPage() {
  await connection()
  const { user, profile } = await requireRole(['partner_admin'])
  const supabase = await createClient()
  const { data: account } = await supabase.from('users').select('college_id').eq('id', user.id).maybeSingle()
  const { data: routes } = account?.college_id ? await supabase.from('routes').select('id, name, origin_name, destination_name, estimated_duration_minutes, status, colleges(name), stops(id, name)').eq('college_id', account.college_id).order('name') : { data: [] }

  return <AppShell profile={profile} activePath="/admin/partner/shared-transport" title="Shared transport" description="Partner routes serving verified students under an active agreement."><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Available partner routes</h2><p className="panel-sub">Availability is planning information; bookings still require approval.</p></div></div>{routes?.length ? <div className="grid">{routes.map((route) => { const collegeRelation = route.colleges as { name?: string } | { name?: string }[] | null; const collegeName = Array.isArray(collegeRelation) ? collegeRelation[0]?.name : collegeRelation?.name; return <article className="route-card" key={route.id}><div className="route-top"><div><h3 className="route-title">{route.name}</h3><p className="route-org">{route.origin_name} → {route.destination_name}</p></div><span className="badge success">{route.status}</span></div><div className="route-meta"><span className="meta-pill">{route.estimated_duration_minutes} min</span><span className="meta-pill">{Array.isArray(route.stops) ? route.stops.length : 0} stops</span><span className="meta-pill">Shared route</span></div><div className="route-footer"><span className="text-sm muted">{collegeName ?? 'Partner college'}</span></div></article> })}</div> : <div className="empty"><h3>No shared routes available</h3><p>Routes appear after a partnership and operator schedule are active.</p></div>}</section></AppShell>
}
