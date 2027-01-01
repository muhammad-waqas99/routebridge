import { connection } from 'next/server'
import { AppShell } from '@/components/layout/app-shell'
import { getServiceClock } from '@/lib/serviceClock'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { getAudit } from './records'
import { AuditExplorer } from './audit-explorer'
import '../system/system.css'

export const instant = false

export default async function AuditPage({ searchParams }: PageProps<'/admin/audit'>) {
  await connection()
  const { profile } = await requireRole(['super_admin'])
  const db = await createClient()
  const [logs, params] = await Promise.all([getAudit(db), searchParams])
  const event = typeof params.eventId === 'string' ? params.eventId : ''
  const record = typeof params.record === 'string' ? params.record : ''
  return (
    <AppShell profile={profile} activePath="/admin/audit" title="Audit activity">
      <AuditExplorer key={event + ':' + record} logs={logs} initial={event} record={record} clock={getServiceClock()} />
    </AppShell>
  )
}
