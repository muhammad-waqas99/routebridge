import Link from 'next/link'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'

import { LoginForm } from '@/components/auth/login-form'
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
      <section className="auth-aside"><Link className="brand" href="/"><span className="brand-mark" aria-hidden="true">↗</span><span className="brand-copy"><span className="brand-name">RouteBridge</span><span className="brand-sub">COLLEGE TRANSPORT</span></span></Link><div><div className="eyebrow">VERIFIED TRANSPORT FALLBACK</div><h1>Keep moving when your usual route changes.</h1><p>Sign in to view approved routes, request an alternative after a missed bus and follow every approval and boarding update.</p></div><p className="text-sm">Approval-based · Role controlled · No live GPS</p></section>
      <section className="auth-content"><div className="auth-card"><h2>Sign in to continue</h2><p>Use a verified RouteBridge account to access the transport fallback workflow.</p><LoginForm /><p className="mt-6 text-center text-sm text-slate-600">
          Need an account?{' '}
          <Link className="font-medium text-slate-900 underline" href="/signup">
            Create a student account
          </Link>
        </p></div></section>
    </main>
  )
}
