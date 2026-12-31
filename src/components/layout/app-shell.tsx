import Link from 'next/link'
import Image from 'next/image'

import { logout } from '@/app/actions/auth'
import { getUnreadNotificationCount } from '@/lib/supabase/operations'
import type { UserRole, UserProfile } from '@/lib/supabase/roleAccess'
import { createClient } from '@/lib/supabase/server'

import { AppIcon } from './app-icon'
import { Brand } from './brand'
import { MobileWorkspaceMenu } from './mobile-workspace-menu'
import { getServiceClock } from '@/lib/serviceClock'
import { ThemeControl } from './theme-control'

export type NavigationItem = {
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
  const clock = getServiceClock()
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
  <div className="rb-app-shell flex min-h-screen">

    {/* SIDEBAR */}
    <aside className="workspace-sidebar fixed inset-y-0 left-0 z-40 hidden w-[250px] flex-col overflow-y-auto border-r border-white/10 bg-[#191a18] text-white lg:flex">

      <div className="flex h-[76px] items-center border-b border-white/10 px-6">
        <Brand href={items[0]?.href ?? '/'} />
      </div>

      <div className="mx-4 mt-6 rounded-xl border border-white/10 bg-white/[0.04] p-4">
        <p className="text-[10px] font-semibold uppercase tracking-[1.5px] text-white/60">
          Workspace
        </p>

        <p className="mt-3 text-sm font-semibold text-white">
          {roleLabel}
        </p>

        <p className="mt-1 truncate text-xs text-white/50">
          {profile.full_name}
        </p>
      </div>

      <div className="px-5 pb-3 pt-8">
        <p className="text-[10px] font-semibold uppercase tracking-[1.5px] text-white/60">
          Menu
        </p>
      </div>

      <nav
        className="flex flex-1 flex-col gap-1 px-3"
        aria-label={`${roleLabel} navigation`}
      >
        {items.map((item) => {
          const isActive = activePath === item.href

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex min-h-[43px] items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition-all ${
                isActive
                  ? 'bg-[#f7c943] text-[#191a18] shadow-sm'
                  : 'text-white/65 hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              <AppIcon name={item.icon} size={17} />

              <span className="flex-1">{item.label}</span>

              {item.href === '/notifications' && unreadCount > 0 && (
                <span
                  className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                    isActive
                      ? 'bg-[#191a18] text-white'
                      : 'bg-[#f7c943] text-[#191a18]'
                  }`}
                  aria-label={`${unreadCount} unread notifications`}
                >
                  {unreadCount}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      <div className="mt-auto p-4">

        <div className="mb-4 rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <div className="flex items-start gap-2">
            <AppIcon name="shield" size={15} />
            <p className="text-[11px] leading-relaxed text-white/55">
              Approved routes only. Every request checks eligibility and available seats.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-white/10 pt-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f7c943] text-sm font-bold text-[#191a18]">
            {getInitials(profile.full_name)}
          </span>

          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">
              {profile.full_name}
            </p>
            <p className="mt-1 text-[11px] text-white/60">
              {roleLabel}
            </p>
          </div>
        </div>

      </div>
    </aside>

    {/* MAIN CONTENT */}
    <div className="rb-main-column flex min-h-screen min-w-0 flex-1 flex-col lg:ml-[250px]">

      {/* TOPBAR */}
      <header className="rb-app-topbar sticky top-0 z-30 flex min-h-[68px] items-center justify-between gap-3 px-3 sm:px-5 lg:px-8">

        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            <MobileWorkspaceMenu
              items={items}
              roleLabel={roleLabel}
              fullName={profile.full_name}
              activePath={activePath}
              unreadCount={unreadCount}
            />
            <Link
              className="flex items-center gap-2 text-sm font-bold tracking-tight"
              href={items[0]?.href ?? '/'}
            >
              <span className="brand-mark">
                <Image
                  src="/routebridge-logo.svg"
                  alt=""
                  width={27}
                  height={27}
                  priority
                />
              </span>
              <span className="hidden min-[380px]:inline">RouteBridge</span>
            </Link>
          </div>

          <div className="rb-breadcrumb hidden min-w-0 items-center gap-2 text-xs sm:flex">
            <span className="shrink-0">{roleLabel}</span>
            <span className="shrink-0 opacity-50">/</span>
            <span className="rb-breadcrumb-current truncate font-semibold">{title}</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
            className="rb-header-icon relative flex h-9 w-9 items-center justify-center rounded-xl transition sm:h-10 sm:w-10"
            href="/notifications"
            title="Notifications"
          >
            <AppIcon name="bell" size={17} />
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border-2 border-[var(--paper)] bg-[#f0b832]" />
            )}
          </Link>

          <ThemeControl />

          <span className="hidden h-9 w-9 items-center justify-center rounded-full bg-[#f7c943] text-xs font-bold text-[#191a18] sm:flex">
            {getInitials(profile.full_name)}
          </span>

          <form action={logout}>
            <button
              aria-label="Log out"
              className="rb-header-icon flex h-9 w-9 items-center justify-center rounded-xl transition sm:h-10 sm:w-10"
              title="Log out"
              type="submit"
            >
              <AppIcon name="logout" size={16} />
            </button>
          </form>
        </div>
      </header>

      {/* PAGE */}
      <main className="rb-page w-full flex-1 px-4 py-7 sm:px-7 lg:px-9">

        <div className="mx-auto w-full max-w-[1450px]">

          <header className="mb-7">
            <div className="rb-page-eyebrow mb-2 text-[10px] font-bold uppercase tracking-[2px]">
              ROUTEBRIDGE WORKSPACE
            </div>

            <h1 className="rb-page-title text-2xl font-bold tracking-tight sm:text-[30px]">
              {title}
            </h1>

            {clock.simulated && <p className="eyebrow">Demo time · {clock.time} PKT</p>}
            {description && (
              <p className="rb-page-description mt-2 max-w-2xl text-[13px] leading-relaxed">
                {description}
              </p>
            )}
          </header>

          {children}

          <footer className="rb-page-footer mt-10 flex flex-col gap-2 border-t py-5 text-[11px] sm:flex-row sm:items-center sm:justify-between">
            <span>
              RouteBridge · College transportation coordination
            </span>

            <span>
              Approved requests · Clear trip updates · No live GPS
            </span>
          </footer>

        </div>

      </main>
    </div>
  </div>
)
}
