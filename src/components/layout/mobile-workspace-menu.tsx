
'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import type { NavigationItem } from './app-shell'
import { AppIcon } from './app-icon'

type MobileWorkspaceMenuProps = {
  items: NavigationItem[]
  roleLabel: string
  fullName: string
  activePath: string
  unreadCount: number
}

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function MobileWorkspaceMenu(props: MobileWorkspaceMenuProps) {
  const pathname = usePathname()
  return <WorkspaceDrawer key={pathname} {...props} />
}

function WorkspaceDrawer({
  items,
  roleLabel,
  fullName,
  activePath,
  unreadCount,
}: MobileWorkspaceMenuProps) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const drawer = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    const menuButton = trigger.current
    const dialog = drawer.current
    dialog?.querySelector('button')?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
      if (event.key !== 'Tab' || !dialog) return
      const controls = dialog.querySelectorAll<HTMLElement>('button, a[href]')
      const first = controls[0]
      const last = controls[controls.length - 1]
      if (document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault()
        if (event.shiftKey) last.focus()
        else first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      if (menuButton?.isConnected) menuButton.focus({ preventScroll: true })
    }
  }, [open])

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={open}
        aria-controls={open ? 'mobile-workspace-drawer' : undefined}
        onClick={() => setOpen((value) => !value)}
        className="rb-menu-trigger"
      >
        <span
          className={`rb-menu-lines ${open ? 'is-open' : ''}`}
          aria-hidden="true"
        >
          <span />
          <span />
          <span />
        </span>
      </button>

      {open && (
        <div className="rb-mobile-nav-layer">

          <button
            type="button"
            aria-label="Close navigation menu"
            className="rb-mobile-nav-backdrop"
            tabIndex={-1}
            onClick={() => setOpen(false)}
          />

          <aside
            ref={drawer}
            id="mobile-workspace-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={`${roleLabel} navigation`}
            className="rb-mobile-drawer"
          >

            <div className="rb-mobile-drawer-head">
              <div className="min-w-0">
                <p className="rb-mobile-overline">WORKSPACE</p>
                <p className="rb-mobile-role">{roleLabel}</p>
              </div>

              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setOpen(false)}
                className="rb-mobile-close"
              >
                <span aria-hidden="true" className="text-xl leading-none">
                  ×
                </span>
              </button>
            </div>

            <div className="rb-mobile-user">
              <span className="rb-mobile-avatar">
                {getInitials(fullName)}
              </span>

              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {fullName}
                </p>
                <p className="mt-0.5 text-xs opacity-60">
                  {roleLabel}
                </p>
              </div>
            </div>

            <nav
              className="rb-mobile-nav-list"
              aria-label={`${roleLabel} menu`}
            >
              <p className="rb-mobile-overline px-3 pb-2">
                MENU
              </p>

              {items.map((item) => {
                const isActive = activePath === item.href
                const showCount =
                  item.href === '/notifications' && unreadCount > 0

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`rb-mobile-nav-link ${
                      isActive ? 'is-active' : ''
                    }`}
                  >
                    <AppIcon name={item.icon} size={18} />

                    <span className="min-w-0 flex-1">
                      {item.label}
                    </span>

                    {showCount && (
                      <span className="rb-mobile-count">
                        {unreadCount}
                      </span>
                    )}

                    {isActive && (
                      <span className="rb-mobile-active-dot" />
                    )}
                  </Link>
                )
              })}
            </nav>

            <div className="rb-mobile-drawer-foot">
              <div className="flex items-start gap-2">
                <AppIcon name="shield" size={15} />

                <p>
                  Verified transport network. Approved routes and eligible requests only.
                </p>
              </div>
            </div>

          </aside>
        </div>
      )}
    </>
  )
}
