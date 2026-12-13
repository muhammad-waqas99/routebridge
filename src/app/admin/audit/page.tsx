import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDateTime } from '@/lib/formatters'

export const instant = false

export default async function AuditPage() {
  await connection()
  const { profile } = await requireRole(['super_admin'])
  const supabase = await createClient()
  const [{ data: logs }, { data: users }] = await Promise.all([supabase.from('audit_logs').select('id, action, entity_type, entity_id, metadata, created_at').order('created_at', { ascending: false }).limit(100), supabase.from('users').select('id, full_name, email')])

  return <AppShell profile={profile} activePath="/admin/audit" title="Audit activity" description="Review the trace of approvals, account changes and operational actions."><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Recent actions</h2><p className="panel-sub">Audit records are shown with readable account and entity context.</p></div><span className="badge info">{logs?.length ?? 0} records</span></div>{logs?.length ? <div className="timeline-list">{logs.map((log) => { const account = users?.find((user) => user.id === log.entity_id); return <article className="timeline-row" key={log.id}><span className="timeline-mark">✓</span><div className="timeline-copy"><div className="timeline-title">{log.action.replaceAll('_', ' ')}</div><div className="timeline-desc">{account?.full_name ?? log.entity_type.replaceAll('_', ' ')}{account?.email ? ` · ${account.email}` : ''}</div></div><span className="timeline-time">{formatDateTime(log.created_at)}</span></article> })}</div> : <div className="empty"><h3>No audit records</h3><p>Platform actions will be recorded here.</p></div>}</section></AppShell>
}
