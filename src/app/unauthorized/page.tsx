import Link from 'next/link'

import { requireCurrentUser } from '@/lib/supabase/auth'

export const instant = false

export default async function UnauthorizedPage() {
  await requireCurrentUser()

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
      <section className="w-full max-w-lg border border-slate-200 bg-white p-8">
        <p className="text-sm font-medium uppercase tracking-wide text-slate-500">RouteBridge</p>
        <h1 className="mt-3 text-2xl font-semibold text-slate-900">Access not available</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Your account does not have permission to access this area.
        </p>
        <Link className="mt-6 inline-block text-sm font-medium text-slate-900 underline" href="/">
          Return home
        </Link>
      </section>
    </main>
  )
}
