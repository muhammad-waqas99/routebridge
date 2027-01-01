'use client'

import { ArrowUpRight, Bell, BusFront, ChevronLeft, ChevronRight, Clock3, Eye, EyeOff, MapPin, Plus, Route, Waypoints } from 'lucide-react'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { StatusOverview } from '@/components/layout/status-overview'
import { CustomSelect } from '@/components/ui/custom-select'
import { ServiceEditor, type Editor } from '../admin/public-transport/service-editor'
import { ShuttleScene } from '../bookings/shuttle-scene'
import {
  Metrics, NoResults, Notice, OperatorWorkspace, QueueRow, QueueRows, revealPanel, Toolbar, type ServiceClock,
} from '../operator/workspace'
import { fareLabel, ServiceDetail, ServiceFacts } from './service-detail'
import type { PublicService } from './services'
import './transit.css'

const adminPath = '/admin/public-transport'
const publicPath = '/public-transport'
const sortOptions = [
  { value: 'name', label: 'Route name' },
  { value: 'fare', label: 'Lowest fare' },
  { value: 'wait', label: 'Shortest wait' },
  { value: 'transfers', label: 'Fewest transfers' },
]

function matches(route: PublicService, filter: string) {
  if (!filter) return true
  if (filter === 'direct') return !route.transfers
  if (filter === 'short') return route.wait <= 10
  return route.status === filter
}

function sortValue(route: PublicService, sort: string) {
  if (sort === 'fare') return route.fareMin ?? Infinity
  if (sort === 'wait') return route.wait
  if (sort === 'transfers') return route.transfers
  return 0
}

type OverviewProps = {
  rows: PublicService[]
  route: PublicService | undefined
  select: (id: string) => void
  edit: (editor: Editor) => void
}

function Overview({ rows, route, select, edit }: OverviewProps) {
  const index = route ? rows.indexOf(route) : -1
  function step(delta: number) {
    select(rows[(index + delta + rows.length) % rows.length].id)
  }
  return (
    <section className="hub-panel shift-card">
      <div className="hub-row">
        <h2>Service overview</h2>
        {route && <div className="shift-step">
          <button aria-label="Previous service" disabled={rows.length < 2} onClick={() => step(-1)}><ChevronLeft size={18} /></button>
          {index + 1} / {rows.length}
          <button aria-label="Next service" disabled={rows.length < 2} onClick={() => step(1)}><ChevronRight size={18} /></button>
        </div>}
      </div>
      {route ? <>
        <div className="shift-banner" aria-live="polite">
          <span>{route.status}</span>
          <h3>{route.name}</h3>
          <p>{route.provider} · {route.mode}</p>
          <ShuttleScene />
        </div>
        <ServiceFacts route={route} />
        <div className="ow-actions">
          <button className="btn" onClick={() => edit({ kind: 'route', route })}>Edit route</button>
          <button className="btn btn-primary" onClick={() => revealPanel('service-details')}>
            <MapPin size={16} />Map & stops ({route.stops.length})
          </button>
        </div>
      </> : <div className="shift-empty"><BusFront size={32} /><h3>No services in this view</h3>
        <button onClick={() => revealPanel('service-list')}>Review filters</button></div>}
    </section>
  )
}

function WaitComparison({ rows, route, select }: Omit<OverviewProps, 'edit'>) {
  const peak = rows.reduce((max, row) => Math.max(max, row.wait), 1)
  return (
    <section className="hub-panel ow-list pt-waits">
      <div className="hub-row"><h2>Average wait times</h2><Clock3 size={18} /></div>
      {rows.map((row) => (
        <button key={row.id} onClick={() => select(row.id)} aria-pressed={route?.id === row.id}>
          {row.name}<strong>{row.wait} min</strong>
          <span><i style={{ width: (row.wait * 100 / peak) + '%' }} /></span>
        </button>
      ))}
    </section>
  )
}

type BoardProps = {
  routes: PublicService[] | null
  initial: string
  clock: ServiceClock
  manage?: boolean
  workspacePath?: string
  children?: ReactNode
}

export function ServiceBoard({ routes, initial, clock, manage = false, workspacePath, children }: BoardProps) {
  const [selected, setSelected] = useState(initial)
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState('')
  const [sort, setSort] = useState('name')
  const [filter, setFilter] = useState('')
  const [tab, setTab] = useState(0)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [message, setMessage] = useState('')
  const services = routes ?? []
  const modes = [...new Set(services.map((item) => item.mode))]
  const keywords = query.trim().toLowerCase()
  const rows = services.filter((row) => matches(row, filter) && (!mode || row.mode === mode) &&
    [row.name, row.provider, row.mode, ...row.stops.map((stop) => stop.name)].join(' ').toLowerCase().includes(keywords))
    .sort((a, b) => sortValue(a, sort) - sortValue(b, sort) || a.name.localeCompare(b.name))
  const route = rows.find((item) => item.id === selected) ?? rows[0]
  const metrics = [
    { id: '', name: manage ? 'All routes' : 'Public routes', Icon: Route },
    manage ? { id: 'active', name: 'Active', Icon: Eye } : { id: 'direct', name: 'Direct', Icon: Waypoints },
    manage ? { id: 'inactive', name: 'Inactive', Icon: EyeOff } : { id: 'short', name: 'Wait ≤ 10 min', Icon: Clock3 },
  ]

  function reset(next = '') {
    setQuery('')
    setMode('')
    setFilter(next)
    setSelected('')
  }

  function open(id: string) {
    setSelected(id)
    revealPanel('service-details')
  }

  function saved(id: string, notice: string) {
    setEditor(null)
    reset()
    setSelected(id)
    setMessage(notice)
    revealPanel('service-notice')
  }

  return (
    <OperatorWorkspace clock={clock} title={manage ? 'Public transport admin' : 'Public information'} className="transit"
      actions={<div className="op-buttons">{manage ?
        <button onClick={() => setEditor({ kind: 'route' })}><Plus size={17} />Add route</button> :
        workspacePath && <Link href={workspacePath}>{workspacePath === adminPath ? 'Manage routes' : 'My workspace'} <ArrowUpRight size={16} /></Link>}</div>}>
      {message && <div id="service-notice" tabIndex={-1}><Notice message={message} clear={() => setMessage('')} /></div>}
      {!routes ? <p role="alert">Could not load routes or stops. Refresh to try again.</p> : <>
        <Metrics selected={filter} onSelect={(value) => { setTab(1); reset(value) }} items={metrics.map((item) => ({
          ...item, count: services.filter((row) => matches(row, item.id)).length,
        }))} />
        {manage ? <div className="hub-grid op-dispatch">
          <Overview rows={rows} route={route} select={setSelected} edit={setEditor} />
          <div className="op-breakdown">
            <StatusOverview series={[
              { label: 'Services', values: services.map((row) => row.mode) },
              { label: 'Availability', values: services.map((row) => row.status) },
            ]} selection={{ tab, focus: tab ? filter : mode }} onSelect={(value) => {
              setTab(value.tab)
              reset(value.tab ? value.focus : '')
              if (!value.tab) setMode(value.focus)
            }} />
            <div className="hub-panel op-links">
              <Link href={route?.status === 'active' ? publicPath + '?routeId=' + route.id : publicPath}>
                <Eye size={17} />Public information<ArrowUpRight size={16} />
              </Link>
              <Link href="/notifications"><Bell size={17} />Notifications<ArrowUpRight size={16} /></Link>
            </div>
          </div>
        </div> : <p className="pt-note"><BusFront size={18} />Only active services are shown. Fares and times are estimates. No ticket sales or live tracking.</p>}
        {initial && !services.some((row) => row.id === initial) && <p role="status">The linked service is unavailable.</p>}
        <div id="service-list" tabIndex={-1}>
          <Toolbar label="Search services" placeholder="Route, provider or stop" value={query} onChange={setQuery}>
            <CustomSelect label="Transport mode" name="mode" value={mode} onValueChange={setMode}
              options={[{ value: '', label: 'All modes' }, ...modes.map((value) => ({ value, label: value }))]} />
            <CustomSelect label="Sort services" name="sort" value={sort} onValueChange={(value) => { setSort(value); setSelected('') }}
              options={sortOptions} />
          </Toolbar>
        </div>
        {!route ? <section className="hub-panel">
          {services.length ? <NoResults label="routes" reset={() => reset()} /> :
            <p>{manage ? 'Add a route to get started.' : 'No active services are published.'}</p>}
        </section> : <div className="ow-grid">
          <div className="pt-stack">
            <section className="hub-panel ow-list" aria-label="Route results">
              <div className="hub-row"><h2>{manage ? 'Route directory' : 'Available services'}</h2><span>{rows.length} {rows.length === 1 ? 'result' : 'results'}</span></div>
              <QueueRows key={[filter, mode, sort, query].join(':')}>
                {rows.map((item) => <QueueRow key={item.id} active={item.id === route.id} onClick={() => open(item.id)}
                  name={item.name} detail={item.provider + ' · ' + item.mode} icon={<BusFront size={20} />}>
                  <span>{fareLabel(item)}</span><span>{item.wait} min wait</span>
                  {manage ? <span className="ow-badge" data-tone={item.status}>{item.status}</span> :
                    <span>{item.transfers ? item.transfers + (item.transfers === 1 ? ' transfer' : ' transfers') : 'Direct'}</span>}
                </QueueRow>)}
              </QueueRows>
            </section>
            {rows.length > 1 && <WaitComparison rows={rows} route={route} select={open} />}
          </div>
          <ServiceDetail canManage={workspacePath === adminPath} key={route.id} route={route} edit={manage ? setEditor : undefined} />
        </div>}
      </>}
      {children}
      {editor && <ServiceEditor editor={editor} saved={saved} close={() => setEditor(null)} />}
    </OperatorWorkspace>
  )
}
