import { connection } from 'next/server'

import { getServiceClock } from '@/lib/serviceClock'
import { getStudents } from '../college/records'
import { VerificationBoard } from './verification-board'
import { AppShell } from '@/components/layout/app-shell'
import { createClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function VerificationPage() {
  await connection()
  const { user, profile } = await requireRole(['college_admin'])
  const supabase = await createClient()
  const { data: account } = await supabase.from('users').select('college_id').eq('id', user.id).maybeSingle()
  const students = await getStudents(supabase, account?.college_id)

  return (
    <AppShell profile={profile} activePath="/admin/verification" title="Student verification">
      <VerificationBoard students={students} clock={getServiceClock()} />
    </AppShell>
  )
}
