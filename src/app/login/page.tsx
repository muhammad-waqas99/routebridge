import Link from 'next/link'
import { redirect } from 'next/navigation'

import { LoginForm } from '@/components/auth/login-form'
import { getAuthenticatedDestination } from '@/lib/supabase/roleAccess'

export const instant = false

export default async function LoginPage() {
  const destination = await getAuthenticatedDestination()

  if (destination) {
    redirect(destination)
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
      <section className="w-full max-w-md border border-slate-200 bg-white p-8">
        <p className="text-sm font-medium uppercase tracking-wide text-slate-500">RouteBridge</p>
        <h1 className="mt-3 text-2xl font-semibold text-slate-900">Sign in to continue</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Use a verified RouteBridge account to access the transport fallback workflow.
        </p>
        <div className="mt-8">
          <LoginForm />
        </div>
        <p className="mt-6 text-center text-sm text-slate-600">
          Need an account?{' '}
          <Link className="font-medium text-slate-900 underline" href="/signup">
            Create a student account
          </Link>
        </p>
      </section>
    </main>
  )
}
