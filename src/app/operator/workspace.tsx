'use client'

import { CalendarDays, Check, ChevronRight, SearchX, X, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { SearchField } from '@/components/ui/search-field'
import { formatDate } from '@/lib/formatters'
import type { getServiceClock } from '@/lib/serviceClock'
import { RefreshDashboard } from '../dashboard/student-activity'
import '../student-shell.css'
import '../dashboard/dashboard.css'
import '../driver/driver.css'
import '../routes/finder.css'
import './operator.css'
import './routes/routes.css'
import './workspace.css'

export type ServiceClock = ReturnType<typeof getServiceClock>

type WorkspaceProps = {
  title: string
  clock: ServiceClock
  actions?: ReactNode
  children: ReactNode
  className?: string
}

export function OperatorWorkspace({ title, clock, actions, children, className = '' }: WorkspaceProps) {
  return (
    <div className={'student-hub driver-hub route-finder op-hub ow ' + className}>
      <header className="hub-heading">
        <div>
          <h1>{title}</h1>
          <div className="service-date">
            <CalendarDays size={16} />{formatDate(clock.date)}
            <span>{clock.simulated && 'Demo · '}{clock.time} PKT</span>
            <RefreshDashboard />
          </div>
        </div>
        {actions}
      </header>
      {children}
    </div>
  )
}

type Metric = { id: string; name: string; count: number; Icon: LucideIcon }

export function Metrics({ items, selected, onSelect }: { items: Metric[]; selected: string; onSelect: (id: string) => void }) {
  return (
    <section className="mr-metrics" aria-label="Quick filters">
      {items.map(({ id, name, count, Icon }) => (
        <button key={id} aria-pressed={selected === id} onClick={() => onSelect(id)}>
          <span className="metric-head"><i><Icon size={19} /></i>{name}</span>
          <strong>{count}</strong>
        </button>
      ))}
    </section>
  )
}

type ToolbarProps = {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}

export function Toolbar({ label, placeholder, value, onChange, children }: ToolbarProps) {
  return (
    <div className="managed-routes">
      <div className="finder-controls">
        <div className="finder-tools">
          <SearchField label={label} placeholder={placeholder} value={value} onChange={onChange} />
          {children}
        </div>
      </div>
    </div>
  )
}

export function Notice({ message, clear }: { message: string; clear: () => void }) {
  if (!message) return null
  return (
    <div className="mr-success" role="status">
      <Check size={17} />{message}
      <button aria-label="Dismiss confirmation" onClick={clear}><X size={16} /></button>
    </div>
  )
}

export function NoResults({ label, reset }: { label: string; reset: () => void }) {
  return (
    <div className="shift-empty">
      <SearchX size={26} />
      <h3>No matching {label}</h3>
      <button onClick={reset}>Clear filters</button>
    </div>
  )
}

export function revealPanel(id: string) {
  requestAnimationFrame(() => {
    const panel = document.getElementById(id)
    panel?.focus({ preventScroll: true })
    panel?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  })
}

type RowProps = { active: boolean; onClick: () => void; icon: ReactNode; name: string; detail: string; children: ReactNode }

export function QueueRows({ children }: { children: React.ReactElement<RowProps>[] }) {
  const [limit, setLimit] = useState(5)
  const visible = Math.max(limit, children.findIndex((row) => row.props.active) + 1)
  return (
    <>
      {children.slice(0, visible)}
      {visible < children.length && <button className="btn ow-more" onClick={() => setLimit(visible + 5)}>
        Show more ({children.length - visible} remaining)
      </button>}
    </>
  )
}

export function QueueRow({ active, onClick, icon, name, detail, children }: RowProps) {
  return (
    <button className="ow-item" aria-pressed={active} onClick={onClick}>
      <span className="ow-avatar">{icon}</span>
      <span><strong>{name}</strong><small>{detail}</small></span>
      <ChevronRight size={17} />
      <span className="ow-meta">{children}</span>
    </button>
  )
}

export function SeatLoad({ reserved, total }: { reserved: number; total: number }) {
  const available = Math.max(0, total - reserved)
  return (
    <div className="ow-seats">
      <div><strong>{available} of {total} seats free</strong><span>{reserved} reserved</span></div>
      <div className="seat-fill"><i style={{ width: Math.min(100, reserved * 100 / (total || 1)) + '%' }} /></div>
    </div>
  )
}
