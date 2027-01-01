'use client'

import { WorkspaceLink } from './workspace-links'
import { useEffect, useRef, useState } from 'react'
import { Search, X, ArrowUpRight } from 'lucide-react'
import type { NavigationItem } from './app-shell'
import { AppIcon } from './app-icon'

export function WorkspaceSearch({ items }: { items: NavigationItem[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const matches = items.filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase()))

  useEffect(() => {
    function open(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        dialog.current?.showModal()
      }
    }
    document.addEventListener('keydown', open)
    return () => document.removeEventListener('keydown', open)
  }, [])

  return (
    <>
      <button
        className="quick-search"
        aria-label="Search workspace"
        onClick={() => dialog.current?.showModal()}
      >
        <Search size={17} />
        <span>Find a page</span>
        <kbd>Ctrl K</kbd>
      </button>
      <dialog ref={dialog} aria-label="Find a page" className="page-finder" onClose={() => setQuery('')}>
        <div>
          <Search size={20} />
          <input
            autoFocus
            type="search"
            placeholder="Find a page"
            aria-label="Page name"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') dialog.current?.querySelector('a')?.click()
            }}
          />
          <button onClick={() => dialog.current?.close()} aria-label="Close search">
            <X size={20} />
          </button>
        </div>
        {matches.map((item) => (
          <WorkspaceLink href={item.href} key={item.href} onClick={() => dialog.current?.close()}>
            <AppIcon name={item.icon} size={18} />
            {item.label}
            <ArrowUpRight size={16} />
          </WorkspaceLink>
        ))}
        {!matches.length && <p role="status">No pages match. Try a shorter name.</p>}
      </dialog>
    </>
  )
}
