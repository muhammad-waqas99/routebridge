import { isLocalDataMode } from '@/lib/dataMode'
import { OperationForm } from '@/components/ui/operation-form'
import { connection } from 'next/server'

import { updateAccountStatus, updateIncidentAction } from '@/app/actions/operations'
import { ResetDemoDataForm } from '@/components/admin/reset-demo-data-form'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { IncidentDetails } from '@/components/incidents/incident-details'
import { AppShell } from '@/components/layout/app-shell'
import { NotificationList } from '@/components/notifications/notification-list'
import { CustomSelect } from '@/components/ui/custom-select'
import { getAnalytics, getIncidents, getNotifications } from '@/lib/supabase/operations'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDateTime } from '@/lib/formatters'

export const instant = false

export default async function SuperAdminPage() {
  await connection()
  const { profile } = await requireRole(['super_admin'])
  const supabase = await createClient()
  const [{ data: users }, { data: colleges }, { data: operators }, { data: partnerships }, { data: auditLogs }, incidentsResult, notificationsResult, analyticsResult] = await Promise.all([
    supabase.from('users').select('id, full_name, email, role, is_active, college_id').order('role').order('full_name'),
    supabase.from('colleges').select('id, name, code, verification_status').order('name'),
    supabase.from('operators').select('id, name, verification_status, owner_user_id').order('name'),
    supabase.from('college_partnerships').select('id, source_college_id, partner_college_id, status').order('created_at', { ascending: false }),
    supabase.from('audit_logs').select('id, actor_id, action, entity_type, entity_id, metadata, created_at').order('created_at', { ascending: false }).limit(100),
    getIncidents(supabase),
    getNotifications(supabase),
    getAnalytics(supabase),
  ])
  return (
    <AppShell profile={profile} activePath="/admin/system" title="Super admin dashboard" description="Review platform entities, account access, partnerships, incidents, analytics and audit activity.">
      {isLocalDataMode() && <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Demo controls</h2><p className="panel-sub">Reset replaces all local accounts, routes, bookings, incidents and notifications with demo records.</p></div><ResetDemoDataForm /></div></section>}
      {analyticsResult.analytics ? <section className="grid stats-grid">{Object.entries(analyticsResult.analytics).map(([label, value]) => <div className="panel stat" key={label}><div className="stat-top"><span className="stat-label">{label.replaceAll(/([A-Z])/g, ' $1')}</span><span className="stat-icon">●</span></div><div className="stat-value">{value}</div><div className="stat-foot">System overview</div></div>)}</section> : null}
      <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Controlled accounts</h2><p className="panel-sub">Role access and account status.</p></div></div><div className="grid">{(users ?? []).map((account) => <article className="driver-action" key={account.id}><span><strong>{account.full_name}</strong><small>{account.email} · {account.role}</small></span><form action={updateAccountStatus} className="actions"><input name="userId" type="hidden" value={account.id} /><CustomSelect name="isActive" defaultValue={String(account.is_active)} className="compact-select" options={[{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }]} /><button className="btn btn-secondary btn-small" type="submit">Update</button></form></article>)}</div></section>
      <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Verified entities</h2><p className="panel-sub">Colleges, operators and partnerships in the demo zone.</p></div></div><div className="grid three"><div><h3 className="panel-title">Colleges</h3>{(colleges ?? []).map((college) => <div className="keyval" key={college.id}><span>{college.name}</span><b>{college.verification_status}</b></div>)}</div><div><h3 className="panel-title">Operators</h3>{(operators ?? []).map((operator) => <div className="keyval" key={operator.id}><span>{operator.name}</span><b>{operator.verification_status}</b></div>)}</div><div><h3 className="panel-title">Partnerships</h3>{(partnerships ?? []).map((partnership) => { const sourceCollege = colleges?.find((college) => college.id === partnership.source_college_id); const partnerCollege = colleges?.find((college) => college.id === partnership.partner_college_id); return <div className="keyval" key={partnership.id}><span>{partnership.status}</span><b>{sourceCollege?.name ?? 'Source'} → {partnerCollege?.name ?? 'Partner'}</b></div> })}</div></div></section>
      <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Incident control</h2><p className="panel-sub">Review platform-wide transport incidents.</p></div></div><div className="grid">{incidentsResult.incidents.map((incident) => <article className="route-card" key={incident.id}><IncidentDetails incident={incident} /><OperationForm action={updateIncidentAction} className="actions"><input name="incidentId" type="hidden" value={incident.id} /><CustomSelect name="status" defaultValue={incident.status} className="compact-select" options={[{ value: 'investigating', label: 'Investigating' }, { value: 'resolved', label: 'Resolved' }, { value: 'closed', label: 'Closed' }]} /><button className="btn btn-secondary btn-small" type="submit">Update</button></OperationForm></article>)}</div><IncidentReportForm /></section>
      <section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Audit activity</h2><p className="panel-sub">Recent actions across RouteBridge.</p></div><span className="badge info">{auditLogs?.length ?? 0} records</span></div><div className="timeline-list">{(auditLogs ?? []).map((log) => { const actor = users?.find((item) => item.id === log.actor_id); return <div className="timeline-row" key={log.id}><span className="timeline-mark">✓</span><div className="timeline-copy"><div className="timeline-title">{log.action.replaceAll('_', ' ')}</div><div className="timeline-desc">{actor?.full_name ?? 'System'}{actor?.email ? ` · ${actor.email}` : ''} · {log.entity_type.replaceAll('_', ' ')}</div></div><span className="timeline-time">{formatDateTime(log.created_at)}</span></div> })}</div></section>
      <NotificationList notifications={notificationsResult.notifications} />
    </AppShell>
  )
}
