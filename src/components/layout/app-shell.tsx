import Link from 'next/link'
import Image from 'next/image'

import { logout } from '@/app/actions/auth'
import { getUnreadNotificationCount } from '@/lib/supabase/operations'
import type { UserRole, UserProfile } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'

import { AppIcon } from './app-icon'
import { Brand } from './brand'
import { ThemeControl } from './theme-control'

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
    { href: '/dashboard', label: 'Dashboard', icon: 'home' },
    { href: '/routes', label: 'Find routes', icon: 'route' },
    { href: '/missed-bus', label: 'Missed my bus', icon: 'alert' },
    { href: '/bookings', label: 'My bookings', icon: 'ticket' },
    { href: '/notifications', label: 'Notifications', icon: 'bell' },
    { href: '/profile', label: 'Profile', icon: 'user' },
  ],
  parent_guardian: [
    { href: '/parent', label: 'Student overview', icon: 'home' },
    { href: '/notifications', label: 'Notifications', icon: 'bell' },
  ],
  operator: [
    { href: '/operator', label: 'Operations', icon: 'grid' },
    { href: '/operator/routes', label: 'Routes', icon: 'route' },
    { href: '/operator/vehicles', label: 'Vehicles', icon: 'bus' },
    { href: '/admin/requests', label: 'Booking requests', icon: 'ticket' },
    { href: '/admin/incidents', label: 'Incidents', icon: 'alert' },
    { href: '/notifications', label: 'Notifications', icon: 'bell' },
  ],
  driver: [
    { href: '/driver', label: 'Driver dashboard', icon: 'bus' },
    { href: '/driver/active', label: 'Active trip', icon: 'route' },
    { href: '/driver/manifest', label: 'Passenger manifest', icon: 'list' },
    { href: '/notifications', label: 'Notifications', icon: 'bell' },
  ],
  college_admin: [
    { href: '/admin/college', label: 'College transport', icon: 'grid' },
    { href: '/admin/verification', label: 'Student verification', icon: 'shield' },
    { href: '/admin/requests', label: 'Booking requests', icon: 'ticket' },
    { href: '/admin/partnerships', label: 'Partnerships', icon: 'link' },
    { href: '/admin/routes', label: 'Routes', icon: 'route' },
    { href: '/admin/incidents', label: 'Incidents', icon: 'alert' },
    { href: '/notifications', label: 'Notifications', icon: 'bell' },
  ],
  partner_admin: [
    { href: '/admin/partner', label: 'Partner transport', icon: 'link' },
    { href: '/admin/partner/partnership', label: 'Partnership', icon: 'shield' },
    { href: '/admin/partner/shared-transport', label: 'Shared transport', icon: 'route' },
    { href: '/admin/incidents', label: 'Incidents', icon: 'alert' },
    { href: '/notifications', label: 'Notifications', icon: 'bell' },
  ],
  public_transport_admin: [
    { href: '/admin/public-transport', label: 'Public transport', icon: 'route' },
    { href: '/public-transport', label: 'Public information', icon: 'list' },
    { href: '/notifications', label: 'Notifications', icon: 'bell' },
  ],
  super_admin: [
    { href: '/admin/system', label: 'System overview', icon: 'grid' },
    { href: '/admin/audit', label: 'Audit activity', icon: 'log' },
    { href: '/admin/incidents', label: 'Incidents', icon: 'alert' },
    { href: '/notifications', label: 'Notifications', icon: 'bell' },
  ],
}

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export async function AppShell({ profile, activePath, title, description, children, navigation }: AppShellProps) {
  const items = navigation ?? navigationByRole[profile.role]
  const roleLabel = roleLabels[profile.role]
  let unreadCount = 0
  try {
    const supabase = await createClient()
    unreadCount = await getUnreadNotificationCount(supabase, profile.id)
  } catch {
    unreadCount = 0
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand href={items[0]?.href ?? '/'} />
        <div className="workspace">
          <small>WORKSPACE</small>
          <strong>{roleLabel}</strong>
          <span className="workspace-org">{profile.full_name}</span>
        </div>
        <div className="nav-label">Workspace</div>
        <nav className="nav-list" aria-label={`${roleLabel} navigation`}>
          {items.map((item) => (
            <Link className={`nav-item ${activePath === item.href ? 'active' : ''}`} href={item.href} key={item.href}>
              <AppIcon name={item.icon} />
              <span>{item.label}</span>
              {item.href === '/notifications' && unreadCount > 0 ? (
                <span className="nav-unread-count" aria-label={`${unreadCount} unread notifications`}>
                  {unreadCount}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
        <div className="side-bottom">
          <div className="approval-note">
            <AppIcon name="shield" size={15} />
            <span>Approved routes only. Every request checks eligibility and available seats.</span>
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
          <div className="mobile-leading">
            <details className="mobile-menu">
              <summary className="mobile-nav-button" aria-label="Toggle workspace navigation"><span className="mobile-menu-open-icon"><AppIcon name="menu" size={18} /></span><span className="mobile-menu-logo"><Image src="/routebridge-logo.svg" alt="RouteBridge" width={30} height={30} priority /></span></summary>
              <div className="mobile-menu-panel">
                <div className="mobile-menu-heading"><span className="eyebrow">WORKSPACE</span><strong>{roleLabel}</strong><span>{profile.full_name}</span></div>
                <nav className="mobile-menu-list" aria-label={`${roleLabel} mobile navigation`}>
                  {items.map((item) => (
                    <Link className={`nav-item ${activePath === item.href ? 'active' : ''}`} href={item.href} key={item.href}>
                      <AppIcon name={item.icon} />
                      <span>{item.label}</span>
                      {item.href === '/notifications' && unreadCount > 0 ? (
                        <span className="nav-unread-count">{unreadCount}</span>
                      ) : null}
                    </Link>
                  ))}
                </nav>
              </div>
            </details>
            <Link className="mobile-brand" href={items[0]?.href ?? '/'}><span className="brand-mark"><Image src="/routebridge-logo.svg" alt="" width={28} height={28} priority /></span><span>RouteBridge</span></Link>
          </div>
          <div className="crumb">{roleLabel} <span className="crumb-separator">/</span> <b>{title}</b></div>
          <div className="top-actions">
            <Link
              aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
              className="top-icon"
              href="/notifications"
              title="Notifications"
            >
              <AppIcon name="bell" size={16} />
              {unreadCount > 0 ? <span className="unread-dot" aria-hidden="true" /> : null}
            </Link>
            <ThemeControl />
            <span className="avatar top-avatar">{getInitials(profile.full_name)}</span>
            <form action={logout}>
              <button aria-label="Log out" className="btn btn-secondary btn-small icon-only-button" title="Log out" type="submit"><AppIcon name="logout" size={16} /></button>
            </form>
          </div>
        </header>

        <main className="content">
          <header className="page-head">
            <div>
              <div className="eyebrow">ROUTEBRIDGE WORKSPACE</div>
              <h1 className="page-title">{title}</h1>
              {description ? <p className="page-desc">{description}</p> : null}
            </div>
          </header>
          {children}
          <footer className="app-footer">
            <span>RouteBridge · College transportation coordination</span>
            <span>Approved requests · clear trip updates · no live GPS</span>
          </footer>
        </main>
      </div>
    </div>
  )
}
