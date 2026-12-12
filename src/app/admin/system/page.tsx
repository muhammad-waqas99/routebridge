import { connection } from 'next/server'

import { updateAccountStatus, updateIncidentAction } from '@/app/actions/operations'
import { IncidentReportForm } from '@/components/incidents/incident-report-form'
import { IncidentDetails } from '@/components/incidents/incident-details'
import { AppShell } from '@/components/layout/app-shell'
import { NotificationList } from '@/components/notifications/notification-list'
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
    supabase.from('audit_logs').select('id, action, entity_type, entity_id, metadata, created_at').order('created_at', { ascending: false }).limit(50),
    getIncidents(supabase),
    getNotifications(supabase),
    getAnalytics(supabase),
  ])
  return (
    <AppShell profile={profile} activePath="/admin/system" title="Super admin dashboard" description="Review platform entities, account access, partnerships, incidents, analytics and audit activity.">
      {analyticsResult.analytics ? <section className="mt-6 grid gap-3 sm:grid-cols-4">{Object.entries(analyticsResult.analytics).map(([label, value]) => <div className="border border-slate-200 bg-white p-4" key={label}><p className="text-xs uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></div>)}</section> : null}
      <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold">Controlled accounts</h2>{(users ?? []).map((account) => <article className="mt-3 flex flex-wrap items-center justify-between gap-3 border border-slate-200 p-3 text-sm" key={account.id}><div><p className="font-medium">{account.full_name} · {account.role}</p><p className="text-slate-600">{account.email} · {account.is_active ? 'Active' : 'Inactive'}</p></div><form action={updateAccountStatus}><input name="userId" type="hidden" value={account.id} /><select className="border border-slate-300 px-2 py-1" defaultValue={String(account.is_active)} name="isActive"><option value="true">Active</option><option value="false">Inactive</option></select><button className="ml-2 underline" type="submit">Update</button></form></article>)}</section>
      <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold">Verified entities</h2><div className="mt-3 grid gap-4 sm:grid-cols-3"><div><h3 className="font-medium">Colleges</h3>{(colleges ?? []).map((college) => <p className="mt-1 text-sm" key={college.id}>{college.name} · {college.verification_status}</p>)}</div><div><h3 className="font-medium">Operators</h3>{(operators ?? []).map((operator) => <p className="mt-1 text-sm" key={operator.id}>{operator.name} · {operator.verification_status}</p>)}</div><div><h3 className="font-medium">Partnerships</h3>{(partnerships ?? []).map((partnership) => { const sourceCollege = colleges?.find((college) => college.id === partnership.source_college_id); const partnerCollege = colleges?.find((college) => college.id === partnership.partner_college_id); return <p className="mt-1 text-sm" key={partnership.id}>{partnership.status} · {sourceCollege?.name ?? 'Source college'} → {partnerCollege?.name ?? 'Partner college'}</p> })}</div></div></section>
      <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold">Incident control</h2>{incidentsResult.incidents.map((incident) => <article className="mt-3 border border-slate-200 p-3" key={incident.id}><IncidentDetails incident={incident} /><form action={updateIncidentAction} className="mt-2"><input name="incidentId" type="hidden" value={incident.id} /><select className="border border-slate-300 px-2 py-1" defaultValue={incident.status} name="status"><option value="investigating">Investigating</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select><button className="ml-2 underline" type="submit">Update</button></form></article>)}<IncidentReportForm /></section>
      <section className="mt-6 border border-slate-200 bg-white p-6"><h2 className="text-xl font-semibold">Audit activity</h2>{(auditLogs ?? []).map((log) => { const account = users?.find((item) => item.id === log.entity_id); return <p className="mt-2 border-b border-slate-100 pb-2 text-sm" key={log.id}>{formatDateTime(log.created_at)} · {log.action} · {account?.full_name ?? log.entity_type.replaceAll('_', ' ')}</p> })}</section>
      <NotificationList notifications={notificationsResult.notifications} />
    </AppShell>
  )
}
