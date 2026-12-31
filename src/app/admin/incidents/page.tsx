import { OperationForm } from '@/components/ui/operation-form'
import { connection } from 'next/server'

import { updateIncidentAction } from '@/app/actions/operations'
import { IncidentDetails } from '@/components/incidents/incident-details'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { AppShell } from '@/components/layout/app-shell'
import { CustomSelect } from '@/components/ui/custom-select'
import { getIncidents } from '@/lib/supabase/operations'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function IncidentsPage() {
  await connection()
  const { profile } = await requireRole(['operator', 'driver', 'college_admin', 'partner_admin', 'super_admin'])
  const { incidents, error } = await getIncidents(await createClient())
  const canUpdate = ['operator', 'college_admin', 'super_admin'].includes(profile.role)

  return <AppShell profile={profile} activePath="/admin/incidents" title="Transport incidents" description="Track reported issues from first response through resolution.">{error ? <div className="notice warning">Incidents could not be loaded right now.</div> : <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Incident queue</h2><p className="panel-sub">Every record includes its reporter, route and trip context when available.</p></div><span className="badge warning">{incidents.length} records</span></div>{incidents.length ? <div className="grid">{incidents.map((incident) => <article className="route-card" key={incident.id}><IncidentDetails incident={incident} />{canUpdate ? <OperationForm action={updateIncidentAction} className="actions"><input name="incidentId" type="hidden" value={incident.id} /><CustomSelect name="status" defaultValue={incident.status} className="compact-select" options={[{ value: 'open', label: 'Open' }, { value: 'investigating', label: 'Investigating' }, { value: 'resolved', label: 'Resolved' }, { value: 'closed', label: 'Closed' }]} /><input className="input compact-input" name="notes" placeholder="Resolution note" /><button className="btn btn-secondary btn-small" type="submit">Update status</button></OperationForm> : null}</article>)}</div> : <div className="empty"><div className="empty-mark">!</div><h3>No incidents recorded</h3><p>New transport safety reports will appear here.</p></div>}{['driver', 'operator', 'college_admin', 'super_admin'].includes(profile.role) ? <IncidentReportForm /> : null}</section>}</AppShell>
}
