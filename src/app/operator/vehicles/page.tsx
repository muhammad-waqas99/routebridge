import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function OperatorVehiclesPage() {
  await connection()
  const { profile } = await requireRole(['operator'])
  const supabase = await createClient()
  const { data: operator } = await supabase.from('operators').select('id').eq('owner_user_id', profile.id).maybeSingle()
  const [{ data: vehicles }, { data: drivers }] = operator ? await Promise.all([supabase.from('vehicles').select('id, name, registration_number, seat_capacity, status').eq('operator_id', operator.id).order('name'), supabase.from('drivers').select('user_id, license_number, verification_status, users(full_name, email)').eq('operator_id', operator.id)]) : [{ data: [] }, { data: [] }]

  return <AppShell profile={profile} activePath="/operator/vehicles" title="Vehicles and drivers" description="Maintain the fleet and confirm driver readiness before scheduling trips."><div className="grid two"><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Vehicles</h2><p className="panel-sub">Capacity and service status.</p></div></div>{vehicles?.length ? <div className="grid">{vehicles.map((vehicle) => <article className="route-card" key={vehicle.id}><div className="route-top"><div><h3 className="route-title">{vehicle.name}</h3><p className="route-org">{vehicle.registration_number}</p></div><span className={`badge ${vehicle.status === 'active' ? 'success' : 'warning'}`}>{vehicle.status}</span></div><div className="route-meta"><span className="meta-pill">{vehicle.seat_capacity} seats</span><span className="meta-pill">Fleet record</span></div></article>)}</div> : <div className="empty"><h3>No vehicles linked</h3><p>Add a vehicle from the operations dashboard.</p></div>}</section><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Drivers</h2><p className="panel-sub">Only verified drivers can receive a trip.</p></div></div>{drivers?.length ? <div className="grid">{drivers.map((driver) => { const user = Array.isArray(driver.users) ? driver.users[0] : driver.users; return <article className="driver-action" key={driver.user_id}><span><strong>{user?.full_name ?? 'Driver'}</strong><small>{user?.email ?? 'Email unavailable'} · License {driver.license_number}</small></span><span className={`badge ${driver.verification_status === 'verified' ? 'success' : 'warning'}`}>{driver.verification_status}</span></article> })}</div> : <div className="empty"><h3>No drivers linked</h3><p>Link drivers from the operations dashboard.</p></div>}</section></div></AppShell>
}
