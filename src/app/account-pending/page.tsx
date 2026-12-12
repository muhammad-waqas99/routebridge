import { connection } from 'next/server'

import { logout } from '@/app/actions/auth'
import { requireCurrentUser } from '@/lib/supabase/auth'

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
    <main className="auth-wrap"><section className="auth-aside"><span className="brand"><span className="brand-mark">↗</span><span className="brand-copy"><span className="brand-name">RouteBridge</span><span className="brand-sub">COLLEGE TRANSPORT</span></span></span><div><div className="eyebrow">ACCOUNT CONTROL</div><h1>Access follows an approved profile.</h1><p>RouteBridge keeps every workspace connected to the role and operational record assigned to it.</p></div></section><section className="auth-content"><div className="auth-card">
        <h2>
          {isInactive ? 'Account inactive' : 'Account access pending'}
        </h2>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {isInactive
            ? 'This account is currently inactive. Contact the RouteBridge administrator for assistance.'
            : 'This role requires an approved profile or linked record before access is available.'}
        </p>
        <p className="mt-4 text-sm text-slate-500">Signed in as {user.email}</p>
        <form action={logout} className="mt-6">
          <button className="bg-slate-900 px-4 py-2.5 text-sm font-medium text-white" type="submit">
            Log out
          </button>
        </form>
      </div></section>
    </main>
  )
}
