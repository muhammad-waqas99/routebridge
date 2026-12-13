import Link from 'next/link'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'

import { LoginForm } from '@/components/auth/login-form'
import { LoginRouteScene } from '@/components/auth/login-route-scene'
import { Brand } from '@/components/layout/brand'
import { ThemeControl } from '@/components/layout/theme-control'
import { getAuthenticatedDestination } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function LoginPage() {
  await connection()
  const destination = await getAuthenticatedDestination()

  if (destination) {
    redirect(destination)
  }

  return (
    <main className="auth-wrap">
      <section className="auth-aside auth-login-aside"><div className="auth-route-art"><LoginRouteScene /></div><div className="auth-aside-content"><Brand /><div><div className="eyebrow">VERIFIED TRANSPORT FALLBACK</div><h1>Keep moving when your usual route changes.</h1><p>Sign in to view approved routes, request an alternative after a missed bus and follow every approval and boarding update.</p></div><p className="text-sm">Approval-based · Role controlled · No live GPS</p></div></section>
      <section className="auth-content"><div className="auth-theme"><ThemeControl /></div><div className="auth-card"><h2>Sign in to continue</h2><p>Use a verified RouteBridge account to access the transport fallback workflow.</p><LoginForm /><p className="text-sm muted">
          Need an account?{' '}
          <Link className="panel-link" href="/signup">
            Create a student account
          </Link>
        </p></div></section>
    </main>
  )
}
