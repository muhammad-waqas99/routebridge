'use client'

import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useRef, useSyncExternalStore } from 'react'

function subscribe(listener: () => void) {
  window.addEventListener('sidebar-change', listener)
  return () => window.removeEventListener('sidebar-change', listener)
}

export function SidebarToggle() {
  const finishMotion = useRef<number | undefined>(undefined)
  const compact = useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.sidebar === 'compact',
    () => false,
  )
  const label = compact ? 'Expand sidebar' : 'Collapse sidebar'
  return (
    <button
      className="sidebar-toggle"
      type="button"
      aria-label={label}
      title={label}
      aria-expanded={!compact}
      aria-controls="workspace-sidebar"
      onClick={(event) => {
        const shell = event.currentTarget.closest<HTMLElement>('.rb-app-shell')
        if (shell && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          shell.dataset.sidebarMoving = 'true'
          window.clearTimeout(finishMotion.current)
          finishMotion.current = window.setTimeout(() => {
            delete shell.dataset.sidebarMoving
          }, 320)
        }
        const next = compact ? 'full' : 'compact'
        document.documentElement.dataset.sidebar = next
        window.dispatchEvent(new Event('sidebar-change'))
        try {
          localStorage.setItem('routebridge-sidebar', next)
        } catch {}
      }}
    >
      {compact ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
    </button>
  )
}
