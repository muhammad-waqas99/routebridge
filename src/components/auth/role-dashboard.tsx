import { logout } from '@/app/actions/auth'

type RoleDashboardProps = {
  title: string
  roleLabel: string
  description: string
}

export function RoleDashboard({ title, roleLabel, description }: RoleDashboardProps) {
  return (
    <div className="min-h-screen bg-slate-50 px-6 py-10">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-slate-500">RouteBridge</p>
            <h1 className="mt-2 text-2xl font-semibold text-slate-900">{title}</h1>
          </div>
          <form action={logout}>
            <button className="border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700" type="submit">
              Log out
            </button>
          </form>
        </header>

        <section className="mt-8 border border-slate-200 bg-white p-6">
          <p className="text-sm font-medium uppercase tracking-wide text-slate-500">Signed-in role</p>
          <h2 className="mt-2 text-xl font-semibold text-slate-900">{roleLabel}</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">{description}</p>
        </section>
      </div>
    </div>
  )
}
