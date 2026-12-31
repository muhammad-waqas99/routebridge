import { OperationForm } from '@/components/ui/operation-form'
import { connection } from 'next/server'

import { decidePartnershipAction } from '@/app/actions/operations'
import { AppShell } from '@/components/layout/app-shell'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDateTime } from '@/lib/formatters'

export const instant = false

export default async function PartnershipsPage() {
  await connection()
  const { user, profile } = await requireRole(['college_admin'])
  const supabase = await createClient()
  const { data: account } = await supabase.from('users').select('college_id').eq('id', user.id).maybeSingle()
  const { data: colleges } = await supabase.from('colleges').select('id, name').order('name')
  const { data: allPartnerships } = await supabase.from('college_partnerships').select('id, source_college_id, partner_college_id, status, requested_at').order('requested_at', { ascending: false })
  const partnerships = (allPartnerships ?? []).filter((partnership) => [partnership.source_college_id, partnership.partner_college_id].includes(account?.college_id))

  return <AppShell profile={profile} activePath="/admin/partnerships" title="College partnerships" description="Approved relationships determine which partner routes can be shared."><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">Partnership requests</h2><p className="panel-sub">Review shared transport agreements connected to your college.</p></div></div>{partnerships?.length ? <div className="grid">{partnerships.map((partnership) => { const source = colleges?.find((college) => college.id === partnership.source_college_id); const partner = colleges?.find((college) => college.id === partnership.partner_college_id); return <article className="route-card" key={partnership.id}><div className="route-top"><div><h3 className="route-title">{source?.name ?? 'Source college'} → {partner?.name ?? 'Partner college'}</h3><p className="route-org">Requested {formatDateTime(partnership.requested_at)}</p></div><span className={`badge ${partnership.status === 'active' ? 'success' : partnership.status === 'rejected' ? 'danger' : 'warning'}`}>{partnership.status}</span></div>{['pending', 'requested'].includes(partnership.status) ? <div className="actions"><OperationForm action={decidePartnershipAction}><input name="partnershipId" type="hidden" value={partnership.id} /><input name="decision" type="hidden" value="approve" /><button className="btn btn-primary btn-small" type="submit">Approve</button></OperationForm><OperationForm action={decidePartnershipAction}><input name="partnershipId" type="hidden" value={partnership.id} /><input name="decision" type="hidden" value="reject" /><button className="btn btn-danger btn-small" type="submit">Reject</button></OperationForm></div> : null}</article> })}</div> : <div className="empty"><h3>No partnership requests</h3><p>New college relationships will appear here.</p></div>}</section></AppShell>
}
