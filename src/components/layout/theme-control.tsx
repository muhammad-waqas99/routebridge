'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { AppIcon } from './app-icon'

type ThemeMode = 'light' | 'dark' | 'system'

const THEME_EVENT = 'routebridge-theme-change'

const modes: Array<{ value: ThemeMode; label: string; description: string; icon: string }> = [
  { value: 'light', label: 'Light', description: 'Bright workspace', icon: 'sun' },
  { value: 'dark', label: 'Dark', description: 'Low-light workspace', icon: 'moon' },
  { value: 'system', label: 'System', description: 'Follow device setting', icon: 'system' },
]

function readStoredMode(): ThemeMode {
  if (typeof window === 'undefined') return 'system'
  let saved: string | null
  try {
    saved = window.localStorage.getItem('routebridge-theme')
  } catch {
    saved = document.documentElement.dataset.themeMode ?? null
  }
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system'
}

function subscribeTheme(callback: () => void) {
  window.addEventListener('storage', callback)
  window.addEventListener(THEME_EVENT, callback)
  return () => {
    window.removeEventListener('storage', callback)
    window.removeEventListener(THEME_EVENT, callback)
  }
}

function getServerThemeSnapshot(): ThemeMode {
  return 'system'
}

function applyTheme(mode: ThemeMode) {
  const dark =
    mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.documentElement.dataset.themeMode = mode
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
}

export function ThemeControl() {
  const mode = useSyncExternalStore(subscribeTheme, readStoredMode, getServerThemeSnapshot)
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    applyTheme(readStoredMode())
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => {
      if (document.documentElement.dataset.themeMode === 'system') applyTheme('system')
    }
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [mode])

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  const current = modes.find((item) => item.value === mode) ?? modes[2]

  return (
    <div className="theme-control" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="theme-trigger"
        aria-label={`Color theme: ${current.label}. Change theme`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <AppIcon name={current.icon} size={16} />
        <span>{current.label}</span>
        <AppIcon name="chevronDown" size={13} />
      </button>
      {open ? (
        <div className="theme-menu" role="menu" aria-label="Color theme">
          {modes.map((item) => (
            <button
              key={item.value}
              type="button"
              role="menuitemradio"
              aria-checked={mode === item.value}
              className={`theme-option ${mode === item.value ? 'selected' : ''}`}
              onClick={() => {
                applyTheme(item.value)
                try {
                  window.localStorage.setItem('routebridge-theme', item.value)
                } catch {}
                window.dispatchEvent(new Event(THEME_EVENT))
                setOpen(false)
                trigger.current?.focus()
              }}
            >
              <span className="theme-option-icon">
                <AppIcon name={item.icon} size={15} />
              </span>
              <span className="theme-option-copy">
                <span className="theme-option-title">{item.label}</span>
                <span className="theme-option-description">{item.description}</span>
              </span>
              <span className="theme-option-check" aria-hidden="true">
                {mode === item.value ? <AppIcon name="check" size={15} /> : null}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
