import Link from 'next/link'

import { requireCurrentUser } from '@/lib/supabase/auth'
import { Brand } from '@/components/layout/brand'
import { ThemeControl } from '@/components/layout/theme-control'

export const instant = false

export default async function UnauthorizedPage() {
  await requireCurrentUser()

  return (
    <main className="auth-wrap access-check"><section className="auth-aside"><Brand /><div><div className="eyebrow">ROLE CONTROLLED</div><h1>That workspace is not available for this account.</h1><p>Return to the public RouteBridge page and sign in with the appropriate approved role.</p></div></section><section className="auth-content"><div className="auth-theme"><ThemeControl /></div><div className="auth-card">
        <h2>Access not available</h2>
        <p className="panel-sub">
          Your account does not have permission to access this area.
        </p>
        <Link className="btn btn-primary" prefetch={false} href="/login">Open my workspace</Link>
        <Link className="btn btn-secondary" href="/">
          Return home
        </Link>
      </div></section>
    </main>
  )
}
