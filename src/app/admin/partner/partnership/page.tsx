import { connection } from 'next/server'
import { AppShell } from '@/components/layout/app-shell'
import { getServiceClock } from '@/lib/serviceClock'
import { requireRole } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'
import { PartnershipBoard } from '../../partnerships/partnership-board'
import { getPartnerAgreements } from '../network'

export const instant = false

export default async function PartnerPartnershipPage({ searchParams }: PageProps<'/admin/partner/partnership'>) {
  await connection()
  const { user, profile } = await requireRole(['partner_admin'])
  const db = await createClient()
  const agreements = await getPartnerAgreements(db, user.id)
  const { agreementId, status } = await searchParams
  const selected = typeof agreementId === 'string' ? agreementId : ''
  const group = status === 'pending' || status === 'active' ? status : 'all'

  return (
    <AppShell profile={profile} activePath="/admin/partner/partnership" title="Partnership">
      <PartnershipBoard partner agreements={agreements} clock={getServiceClock()}
        key={selected + group} initialId={selected} initialGroup={group} />
    </AppShell>
  )
}
