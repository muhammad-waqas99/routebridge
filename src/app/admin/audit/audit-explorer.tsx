'use client'

import { ArrowUpRight, CalendarClock, Check, Copy, History, LayoutGrid, UserRound, UsersRound } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { CustomSelect } from '@/components/ui/custom-select'
import { formatDateTime } from '@/lib/formatters'
import { Metrics, NoResults, OperatorWorkspace, QueueRow, QueueRows, Toolbar, revealPanel, type ServiceClock } from '../../operator/workspace'
import type { AuditEvent } from './records'

function Reference({ name, value }: { name: string; value: string }) {
  const [feedback, setFeedback] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setFeedback('Copied')
    } catch {
      setFeedback('Select the ID to copy it manually.')
    }
  }
  return (
    <div className="audit-ref">
      <dl><dt>{name}</dt><dd>{value}</dd></dl>
      <button aria-label={'Copy ' + name} onClick={copy}>{feedback === 'Copied' ? <Check size={16} /> : <Copy size={16} />}</button>
      {feedback && <small role="status">{feedback}</small>}
    </div>
  )
}

function EventDetail({ event, narrow }: { event: AuditEvent; narrow: (record: string) => void }) {
  const record = event.record
  const account = ['user', 'student'].includes(event.entity)
  const related = event.entity === 'incident' ? '/admin/incidents?incidentId=' : account ? '/admin/system?accountId=' : ''
  return (
    <section aria-label="Event details" id="audit-detail" className="hub-panel ow-detail" tabIndex={-1}>
      <div className="ow-ticket">
        <div><History size={18} />Audit event<span>{event.entity}</span></div>
        <h2>{event.action}</h2>
        <div><CalendarClock size={17} />{formatDateTime(event.time)} PKT</div>
      </div>
      <dl className="ow-facts">
        <div><dt>Performed by</dt><dd>{event.actor}<small>{event.email}</small></dd></div>
      </dl>
      {event.actorId && event.email && <Link className="ow-link" href={'/admin/system?accountId=' + event.actorId}>
        Actor account <ArrowUpRight size={16} /></Link>}
      <div className="audit-references">
        <Reference name="Event ID" value={event.id} />
        {record ? <Reference name="Record ID" value={record} /> : <dl><dt>Record ID</dt><dd>Unavailable</dd></dl>}
      </div>
      {record && <div className="ow-actions">
        <button className="btn" onClick={() => narrow(record)}>Record history</button>
        {related && <Link className="btn btn-primary" href={related + encodeURIComponent(record)}>
          {account ? 'View account' : 'View incident'}<ArrowUpRight size={16} /></Link>}
      </div>}
    </section>
  )
}

type Props = { logs: AuditEvent[] | null; initial: string; record: string; clock: ServiceClock }

export function AuditExplorer({ logs, initial, record, clock }: Props) {
  const [id, setId] = useState(initial)
  const [query, setQuery] = useState('')
  const [reference, setReference] = useState(record)
  const [includeActor, setIncludeActor] = useState(true)
  const [entity, setEntity] = useState('')
  const [source, setSource] = useState('')
  const [order, setOrder] = useState('recent')
  const events = logs ?? []
  const actors = events.filter((item) => item.actorId).length
  const groups = [...new Set(events.map((item) => item.entity))].sort()
  const rows = events.filter((item) => (!reference || item.record === reference || (includeActor && item.actorId === reference)) &&
    (!source || (source === 'account') === Boolean(item.actorId)) && (!entity || entity === item.entity) &&
    [item.id, item.actor, item.email, item.action, item.entity, item.record, item.actorId].join(' ').toLowerCase()
      .includes(query.trim().toLowerCase().replaceAll('_', ' ')))
  if (order === 'oldest') rows.reverse()
  const current = rows.find((item) => item.id === id) ?? rows[0]
  useEffect(() => {
    if (initial) revealPanel('audit-detail')
  }, [initial])

  function reset(group = '', target = '') {
    setReference(target)
    setIncludeActor(false)
    setQuery('')
    setEntity('')
    setSource(group)
    setId('')
    setOrder('recent')
  }
  return (
    <OperatorWorkspace title="Audit activity" clock={clock} className="system-admin" actions={
      <div className="op-buttons"><Link href="/admin/system"><LayoutGrid size={17} />System overview</Link></div>
    }>
      {!logs ? <p role="alert">Unable to load audit activity. Refresh to retry.</p> : <>
        <Metrics selected={source} onSelect={reset} items={[
          { id: '', name: 'All events', count: events.length, Icon: History },
          { id: 'account', name: 'By account', count: actors, Icon: UsersRound },
          { id: 'system', name: 'System', count: events.length - actors, Icon: LayoutGrid },
        ]} />
        <Toolbar label="Search events" placeholder="Action, person or reference" value={query} onChange={setQuery}>
          <CustomSelect name="entity" label="Record type" value={entity} onValueChange={setEntity}
            options={[{ value: '', label: 'All records' }, ...groups.map((value) => ({ value, label: value }))]} />
          <CustomSelect name="order" label="Event order" value={order} onValueChange={(value) => { setOrder(value); setId('') }}
            options={[{ value: 'recent', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }]} />
        </Toolbar>
        <div className="hub-row">
          <p>{reference ? 'Related activity in the latest 100 events' : 'Showing up to 100 recent events'}</p>
          <button className="ow-link" onClick={() => reset()}>Reset filters</button>
        </div>
        {id && !events.some((item) => item.id === id) && <p role="status">The linked event is outside this list.</p>}
        {current ? <div className="ow-grid">
          <section className="hub-panel ow-list" aria-label="Event timeline" tabIndex={-1} id="events">
            <div className="hub-row"><h2>Recent actions</h2><span>{rows.length} of {events.length}</span></div>
            <QueueRows key={[entity, query, reference, source, order].join(':')}>
              {rows.map((item) => <QueueRow key={item.id} active={current.id === item.id}
                name={item.action} detail={item.actor} icon={item.actorId ? <UserRound size={18} /> : <LayoutGrid size={18} />}
                onClick={() => { setId(item.id); revealPanel('audit-detail') }}>
                <span className="ow-badge" data-tone={item.entity === 'incident' ? 'high' : 'active'}>{item.entity}</span>
                <time dateTime={item.time}>{formatDateTime(item.time)}</time>
              </QueueRow>)}
            </QueueRows>
          </section>
          <EventDetail key={current.id} event={current} narrow={(value) => { reset('', value); revealPanel('events') }} />
        </div> : <section className="hub-panel">
          {events.length ? <NoResults label="events" reset={() => reset()} /> :
            <div className="shift-empty"><History size={36} /><h3>No audit records</h3><p>Recorded platform actions will appear here.</p></div>}
        </section>}
      </>}
    </OperatorWorkspace>
  )
}
