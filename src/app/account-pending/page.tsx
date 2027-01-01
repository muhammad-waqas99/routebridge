import { Disclosure } from '@/components/ui/disclosure'
import Link from 'next/link'
import { connection } from 'next/server'

import { logout } from '@/app/actions/auth'
import { requireCurrentUser } from '@/lib/supabase/auth'
import { Brand } from '@/components/layout/brand'
import { ThemeControl } from '@/components/layout/theme-control'

export const instant = false

export default async function AccountPendingPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>
}) {
  await connection()
  const user = await requireCurrentUser()
  const { reason } = await searchParams
  const isInactive = reason === 'inactive'

  return (
    <main className="auth-wrap access-check"><section className="auth-aside"><Brand /><div><div className="eyebrow">ACCOUNT CONTROL</div><h1>Access follows an approved profile.</h1><p>RouteBridge keeps every workspace connected to the role and operational record assigned to it.</p></div></section><section className="auth-content"><div className="auth-theme"><ThemeControl /></div><div className="auth-card">
        <h2>
          {isInactive ? 'Account inactive' : 'Account access pending'}
        </h2>
        <p className="panel-sub">
          {isInactive
            ? 'This account is currently inactive. Contact the RouteBridge administrator for assistance.'
            : 'This role requires an approved profile or linked record before access is available.'}
        </p>
        <p className="text-sm muted">Signed in as {user.email}</p>
        <Disclosure className="stop-preview" label={isInactive ? 'How to restore access' : 'What happens next?'}>
          <p>Ask your college or operator to confirm the role attached to your email. Once confirmed, <Link className="panel-link" prefetch={false} href="/login">check access again</Link>.</p>
        </Disclosure>
        <form action={logout} className="actions">
          <button className="btn btn-primary" type="submit">
            Log out
          </button>
        </form>
      </div></section>
    </main>
  )
}
