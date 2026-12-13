import { logout } from '@/app/actions/auth'

type RoleDashboardProps = {
  title: string
  roleLabel: string
  description: string
}

export function RoleDashboard({ title, roleLabel, description }: RoleDashboardProps) {
  return (
    <main className="auth-wrap">
      <section className="auth-content"><div className="auth-card">
        <header className="page-head">
          <div>
            <div className="eyebrow">ROUTEBRIDGE</div>
            <h1 className="page-title">{title}</h1>
          </div>
          <form action={logout} className="actions">
            <button className="btn btn-secondary" type="submit">
              Log out
            </button>
          </form>
        </header>

        <section className="panel panel-pad">
          <p className="eyebrow">Signed-in role</p>
          <h2 className="panel-title">{roleLabel}</h2>
          <p className="panel-sub">{description}</p>
        </section>
      </div></section>
    </main>
  )
}
