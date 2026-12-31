import { connection } from 'next/server'
import { redirect } from 'next/navigation'

import { demoAccounts } from '@/components/auth/demo-accounts'
import { resolveSeedPassword } from '@/lib/security/localSeed'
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

  const quickLogin = isLocalDataMode() && !process.env.ROUTEBRIDGE_DEMO_PASSWORD?.trim()
  const accounts = quickLogin ? demoAccounts : demoAccounts.slice(0, 4).map(account => ({
    ...account, name: account.roleLabel, email: '',
  }))
  return <LoginWorkspace accounts={accounts} demoPassword={quickLogin ? resolveSeedPassword() : undefined} />
}
