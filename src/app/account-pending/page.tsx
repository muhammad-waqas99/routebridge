import { logout } from '@/app/actions/auth'
import { requireCurrentUser } from '@/lib/supabase/auth'

export const instant = false

export default async function AccountPendingPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>
}) {
  const user = await requireCurrentUser()
  const { reason } = await searchParams
  const isInactive = reason === 'inactive'

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
      <section className="w-full max-w-lg border border-slate-200 bg-white p-8">
        <p className="text-sm font-medium uppercase tracking-wide text-slate-500">RouteBridge</p>
        <h1 className="mt-3 text-2xl font-semibold text-slate-900">
          {isInactive ? 'Account inactive' : 'Account access pending'}
        </h1>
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
      </section>
    </main>
  )
}
