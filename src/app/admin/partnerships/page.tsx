import { getServiceClock } from '@/lib/serviceClock'
import { getAgreements } from '../college/records'
import { PartnershipBoard } from './partnership-board'
import { connection } from 'next/server'

import { AppShell } from '@/components/layout/app-shell'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function PartnershipsPage() {
  await connection()
  const { user, profile } = await requireRole(['college_admin'])
  const supabase = await createClient()
  const { data: account } = await supabase.from('users').select('college_id').eq('id', user.id).maybeSingle()
  const agreements = await getAgreements(supabase, account?.college_id)

  return (
    <AppShell profile={profile} activePath="/admin/partnerships" title="College partnerships">
      <PartnershipBoard agreements={agreements} clock={getServiceClock()} />
    </AppShell>
  )
}
