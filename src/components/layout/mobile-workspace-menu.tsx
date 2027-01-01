
'use client'

import { useEffect, useRef, useState } from 'react'
import { WorkspaceLinks } from './workspace-links'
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

  function closeDrawer() {
    const panel = drawer.current
    if (!panel || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setOpen(false)
      return
    }
    const exit = panel.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-100%)' }], {
      duration: 170,
      easing: 'ease-in',
      fill: 'forwards',
    })
    exit.onfinish = () => setOpen(false)
  }

  useEffect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    const menuButton = trigger.current
    const dialog = drawer.current
    dialog?.querySelector('button')?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDrawer()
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
            onClick={closeDrawer}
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
                onClick={closeDrawer}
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

              <WorkspaceLinks items={items} activePath={activePath} unreadCount={unreadCount} onSelect={() => setOpen(false)} />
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
