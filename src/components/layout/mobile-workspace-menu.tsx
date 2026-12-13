'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { AppIcon } from './app-icon'
import type { NavigationItem } from './app-shell'

type MobileWorkspaceMenuProps = {
  items: NavigationItem[]
  roleLabel: string
  fullName: string
  activePath: string
  unreadCount: number
}

export function MobileWorkspaceMenu({ items, roleLabel, fullName, activePath, unreadCount }: MobileWorkspaceMenuProps) {
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    if (!isOpen) return

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }

    document.addEventListener('keydown', closeOnEscape)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', closeOnEscape)
      document.body.style.overflow = ''
    }
  }, [isOpen])

  return (
    <div className={`mobile-workspace-menu ${isOpen ? 'is-open' : ''}`}>
      <button
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close workspace navigation' : 'Open workspace navigation'}
        className="mobile-nav-button"
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        <span className={isOpen ? 'mobile-menu-logo' : 'mobile-menu-open-icon'}>
          {isOpen ? <Image src="/routebridge-logo.svg" alt="RouteBridge" width={34} height={34} priority /> : <AppIcon name="menu" size={18} />}
        </span>
      </button>

      {isOpen ? <button aria-label="Close workspace navigation" className="mobile-menu-backdrop" onClick={() => setIsOpen(false)} type="button" /> : null}

      <aside aria-label={`${roleLabel} mobile navigation`} className={`mobile-menu-panel ${isOpen ? 'is-open' : ''}`}>
        <div className="mobile-menu-heading">
          <span className="eyebrow">WORKSPACE</span>
          <strong>{roleLabel}</strong>
          <span>{fullName}</span>
        </div>
        <nav className="mobile-menu-list">
          {items.map((item) => (
            <Link className={`nav-item ${activePath === item.href ? 'active' : ''}`} href={item.href} key={item.href} onClick={() => setIsOpen(false)}>
              <AppIcon name={item.icon} />
              <span>{item.label}</span>
              {item.href === '/notifications' && unreadCount > 0 ? <span className="nav-unread-count">{unreadCount}</span> : null}
            </Link>
          ))}
        </nav>
      </aside>
    </div>
  )
}
