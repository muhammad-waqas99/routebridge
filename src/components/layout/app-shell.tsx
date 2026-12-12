import Link from 'next/link'

import { logout } from '@/app/actions/auth'
import type { UserRole, UserProfile } from '@/lib/supabase/roleAccess'

type NavigationItem = {
  href: string
  label: string
  icon: string
}

type AppShellProps = {
  profile: UserProfile
  activePath: string
  title: string
  description?: string
  children: React.ReactNode
  navigation?: NavigationItem[]
}

const roleLabels: Record<UserRole, string> = {
  student: 'Student',
  parent_guardian: 'Parent / guardian',
  operator: 'Operator',
  driver: 'Driver',
  college_admin: 'College admin',
  partner_admin: 'Partner admin',
  public_transport_admin: 'Public transport admin',
  super_admin: 'Super admin',
}

const navigationByRole: Record<UserRole, NavigationItem[]> = {
  student: [
    { href: '/dashboard', label: 'Dashboard', icon: '⌂' },
    { href: '/routes', label: 'Find routes', icon: '↗' },
    { href: '/missed-bus', label: 'Missed my bus', icon: '!' },
  ],
  parent_guardian: [{ href: '/parent', label: 'Student overview', icon: '⌂' }],
  operator: [{ href: '/operator', label: 'Operations', icon: '▦' }],
  driver: [{ href: '/driver', label: 'Driver dashboard', icon: '▣' }],
  college_admin: [{ href: '/admin/college', label: 'College transport', icon: '▦' }],
  partner_admin: [{ href: '/admin/partner', label: 'Partner transport', icon: '↔' }],
  public_transport_admin: [{ href: '/admin/public-transport', label: 'Public transport', icon: '◉' }],
  super_admin: [{ href: '/admin/system', label: 'System overview', icon: '⌘' }],
}

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function AppShell({ profile, activePath, title, description, children, navigation }: AppShellProps) {
  const items = navigation ?? navigationByRole[profile.role]
  const roleLabel = roleLabels[profile.role]

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href={items[0]?.href ?? '/'}>
          <span className="brand-mark" aria-hidden="true">↗</span>
          <span className="brand-copy">
            <span className="brand-name">RouteBridge</span>
            <span className="brand-sub">COLLEGE TRANSPORT</span>
          </span>
        </Link>

        <div className="workspace">
          <small>WORKSPACE</small>
          <strong>{roleLabel}</strong>
        </div>

        <div className="nav-label">Navigation</div>
        <nav className="nav-list" aria-label={`${roleLabel} navigation`}>
          {items.map((item) => (
            <Link className={`nav-item ${activePath === item.href ? 'active' : ''}`} href={item.href} key={item.href}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="side-bottom">
          <div className="approval-note">
            <span aria-hidden="true">✓</span>
            <span>Access is controlled by verification, route approval and seat availability.</span>
          </div>
          <div className="user-row">
            <span className="avatar">{getInitials(profile.full_name)}</span>
            <span>
              <span className="user-name">{profile.full_name}</span>
              <span className="user-role">{roleLabel}</span>
            </span>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="crumb">RouteBridge <b>/ {title}</b></div>
          <div className="top-actions">
            <span className="role-select">{roleLabel}</span>
            <form action={logout}>
              <button className="btn btn-secondary btn-small" type="submit">Log out</button>
            </form>
          </div>
        </header>

        <main className="content">
          <header className="page-head">
            <div>
              <div className="eyebrow">ROUTEBRIDGE</div>
              <h1 className="page-title">{title}</h1>
              {description ? <p className="page-desc">{description}</p> : null}
            </div>
          </header>
          {children}
        </main>
      </div>
    </div>
  )
}
