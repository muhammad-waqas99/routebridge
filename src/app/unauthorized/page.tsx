import Link from 'next/link'

import { requireCurrentUser } from '@/lib/supabase/auth'

export const instant = false

export default async function UnauthorizedPage() {
  await requireCurrentUser()

  return (
    <main className="auth-wrap"><section className="auth-aside"><span className="brand"><span className="brand-mark">↗</span><span className="brand-copy"><span className="brand-name">RouteBridge</span><span className="brand-sub">COLLEGE TRANSPORT</span></span></span><div><div className="eyebrow">ROLE CONTROLLED</div><h1>That workspace is not available for this account.</h1><p>Return to the public RouteBridge page and sign in with the appropriate approved role.</p></div></section><section className="auth-content"><div className="auth-card">
        <h2>Access not available</h2>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Your account does not have permission to access this area.
        </p>
        <Link className="mt-6 inline-block text-sm font-medium text-slate-900 underline" href="/">
          Return home
        </Link>
      </div></section>
    </main>
  )
}
