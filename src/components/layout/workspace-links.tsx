'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSyncExternalStore, type ComponentProps } from 'react'
import { AppIcon } from './app-icon'
import type { NavigationItem } from './app-shell'

function subscribe(listener: () => void) {
  window.addEventListener('hashchange', listener)
  window.addEventListener('popstate', listener)
  return () => {
    window.removeEventListener('hashchange', listener)
    window.removeEventListener('popstate', listener)
  }
}

export function WorkspaceLink({ href, ...props }: ComponentProps<'a'> & { href: string }) {
  const path = usePathname()
  if (href.startsWith(path + '#') || (path === '/parent' && href === path)) {
    return <a {...props} href={href === path ? path + '#' : href} />
  }
  return <Link {...props} href={href} />
}

type WorkspaceLinksProps = {
  activePath: string
  items: NavigationItem[]
  unreadCount: number
  onSelect?: () => void
}

export function WorkspaceLinks({ activePath, items, unreadCount, onSelect }: WorkspaceLinksProps) {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => '')
  const active = items.find(item => item.href === activePath + hash)
    ?? items.find(item => item.href === activePath)
    ?? items.find(item => activePath.startsWith(item.href + '/'))
  const mobile = Boolean(onSelect)

  return items.map(item => {
    const current = active === item
    const desktopStyle = current
      ? 'bg-[#f7c943] text-[#191a18] shadow-sm'
      : 'text-white/65 hover:bg-white/[0.07] hover:text-white'
    const badgeStyle = current ? 'bg-[#191a18] text-white' : 'bg-[#f7c943] text-[#191a18]'
    return (
      <WorkspaceLink
        key={item.href}
        title={item.label}
        aria-label={item.label}
        href={item.href}
        onClick={onSelect}
        aria-current={current ? 'page' : undefined}
        className={mobile
          ? `rb-mobile-nav-link${current ? ' is-active' : ''}`
          : `group flex min-h-[43px] items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition-all ${desktopStyle}`}
      >
        <AppIcon name={item.icon} size={mobile ? 18 : 17} />
        <span className="min-w-0 flex-1">{item.label}</span>
        {item.href === '/notifications' && unreadCount > 0 && (
          <span
            className={mobile ? 'rb-mobile-count' : `flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold ${badgeStyle}`}
            aria-label={`${unreadCount} unread notifications`}
          >
            {unreadCount}
          </span>
        )}
        {mobile && current && <span className="rb-mobile-active-dot" />}
      </WorkspaceLink>
    )
  })
}
