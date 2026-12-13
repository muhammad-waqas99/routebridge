import { connection } from 'next/server'
import { redirect } from 'next/navigation'

import { LoginWorkspace } from '@/components/auth/login-workspace'
import { isLocalDataMode } from '@/lib/dataMode'
import { getAuthenticatedDestination } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function LoginPage() {
  await connection()
  const destination = await getAuthenticatedDestination()

  if (destination) {
    redirect(destination)
  }

  return <LoginWorkspace showDemoAccounts={isLocalDataMode()} />
}
