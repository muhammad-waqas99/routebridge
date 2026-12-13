import { connection } from 'next/server'
import { redirect } from 'next/navigation'

import { SignupWorkspace } from '@/components/auth/signup-workspace'
import { createClient } from '@/lib/supabase/server'
import { getAuthenticatedDestination } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function SignupPage() {
  await connection()
  const destination = await getAuthenticatedDestination()

  if (destination) {
    redirect(destination)
  }

  const supabase = await createClient()
  const { data: colleges } = await supabase
    .from('colleges')
    .select('id, name, code')
    .eq('verification_status', 'verified')
    .order('name')

  return <SignupWorkspace colleges={colleges ?? []} />
}
