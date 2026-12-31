import { OperationForm } from '@/components/ui/operation-form'
import { connection } from 'next/server'

import { decidePartnershipAction } from '@/app/actions/operations'
import { AppShell } from '@/components/layout/app-shell'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'
import { formatDateTime } from '@/lib/formatters'

export const instant = false

export default async function PartnerPartnershipPage() {
  await connection()
  const { user, profile } = await requireRole(['partner_admin'])
  const supabase = await createClient()
  const { data: account } = await supabase.from('users').select('college_id').eq('id', user.id).maybeSingle()
  const { data: allPartnerships } = await supabase.from('college_partnerships').select('id, source_college_id, partner_college_id, status, requested_at').order('requested_at', { ascending: false })
  const partnerships = (allPartnerships ?? []).filter((partnership) => [partnership.source_college_id, partnership.partner_college_id].includes(account?.college_id))
  const { data: colleges } = await supabase.from('colleges').select('id, name')

  return <AppShell profile={profile} activePath="/admin/partner/partnership" title="Partnership" description="Agreement status and shared transport controls for partner colleges."><section className="panel panel-pad"><div className="panel-head"><div><h2 className="panel-title">College agreements</h2><p className="panel-sub">Partner route availability depends on an active agreement.</p></div></div>{partnerships.length ? <div className="grid">{partnerships.map((partnership) => { const source = colleges?.find((college) => college.id === partnership.source_college_id); const partner = colleges?.find((college) => college.id === partnership.partner_college_id); return <article className="route-card" key={partnership.id}><div className="route-top"><div><h3 className="route-title">{source?.name ?? 'Source'} → {partner?.name ?? 'Partner'}</h3><p className="route-org">Requested {formatDateTime(partnership.requested_at)}</p></div><span className={`badge ${partnership.status === 'active' ? 'success' : 'warning'}`}>{partnership.status}</span></div>{['pending', 'requested'].includes(partnership.status) ? <div className="actions"><OperationForm action={decidePartnershipAction}><input name="partnershipId" type="hidden" value={partnership.id} /><input name="decision" type="hidden" value="approve" /><button className="btn btn-primary btn-small" type="submit">Approve</button></OperationForm><OperationForm action={decidePartnershipAction}><input name="partnershipId" type="hidden" value={partnership.id} /><input name="decision" type="hidden" value="reject" /><button className="btn btn-danger btn-small" type="submit">Reject</button></OperationForm></div> : null}</article> })}</div> : <div className="empty"><h3>No active agreement</h3><p>A college partnership request will appear here when submitted.</p></div>}</section></AppShell>
}
