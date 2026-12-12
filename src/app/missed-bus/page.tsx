import Link from 'next/link'

import { logout } from '@/app/actions/auth'
import { MissedBusForm } from '@/components/missed-bus/missed-bus-form'
import { getMissedBusOptions } from '@/lib/supabase/missedBus'
import { requireRole } from '@/lib/supabase/roleAccess'

export const instant = false

function formatStatus(status: string) {
  return status.replaceAll('_', ' ')
}

export default async function MissedBusPage() {
  await requireRole(['student'])
  const { trips, request, error } = await getMissedBusOptions()

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10">
      <div className="mx-auto max-w-3xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <Link className="text-sm font-medium uppercase tracking-wide text-slate-500" href="/dashboard">
              RouteBridge
            </Link>
            <h1 className="mt-2 text-2xl font-semibold text-slate-900">Missed My Bus</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Tell us about the trip you missed so approved alternatives can be checked.
            </p>
          </div>
          <form action={logout}>
            <button className="border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700" type="submit">
              Log out
            </button>
          </form>
        </header>

        {error ? (
          <p className="mt-8 border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">{error}</p>
        ) : request ? (
          <section className="mt-8 border border-amber-200 bg-amber-50 p-6">
            <p className="text-xs font-medium uppercase tracking-wide text-amber-800">Active request</p>
            <h2 className="mt-2 text-xl font-semibold capitalize text-amber-950">{formatStatus(request.status)}</h2>
            <p className="mt-2 text-sm leading-6 text-amber-900">
              Your request is saved. Route alternatives can be added after the matching workflow is connected.
            </p>
            {request.reason ? <p className="mt-3 text-sm text-amber-900">Reason: {request.reason}</p> : null}
          </section>
        ) : (
          <section className="mt-8 border border-slate-200 bg-white p-6">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Request transport help</p>
            <h2 className="mt-2 text-xl font-semibold text-slate-900">Submit a missed-bus request</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Select today&apos;s trip and your pickup stop. You can have one active request at a time.
            </p>
            <div className="mt-6">
              <MissedBusForm trips={trips} />
            </div>
          </section>
        )}

        <Link className="mt-6 inline-block text-sm font-medium text-slate-900 underline" href="/dashboard">
          Back to dashboard
        </Link>
      </div>
    </main>
  )
}
