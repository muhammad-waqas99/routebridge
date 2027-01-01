'use client'

import { CheckCheck, ClipboardList, Plus, ShieldAlert, TriangleAlert, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { reportIncidentAction, updateIncidentAction } from '@/app/actions/operations'
import { CustomSelect } from '@/components/ui/custom-select'
import { OperationForm } from '@/components/ui/operation-form'
import { formatDate, formatDateTime, formatTime } from '@/lib/formatters'
import type { IncidentItem } from '@/lib/supabase/operations'
import type { TodayServices } from '../../operator/services'
import { options } from '../../operator/setup'
import { Metrics, NoResults, Notice, OperatorWorkspace, QueueRow, QueueRows, revealPanel, Toolbar, type ServiceClock } from '../../operator/workspace'

const levels = ['critical', 'high', 'medium', 'low']
const states = ['open', 'investigating', 'resolved', 'closed']
const active = (item: IncidentItem) => ['open', 'investigating'].includes(item.status)
type IncidentServices = Pick<NonNullable<TodayServices>[number], 'id' | 'name' | 'time'>[] | null

type IncidentProps = {
  driver?: boolean
  system?: boolean
  ongoingOnly?: boolean
  compose?: boolean
  partner: boolean
  canReport: boolean
  items: IncidentItem[]
  services: IncidentServices
  selected: string
  clock: ServiceClock
  failed: boolean
}

export function IncidentComposer({ services, done }: { services: IncidentServices; done?: () => void }) {
  const [level, setLevel] = useState('low')
  async function save(data: FormData) {
    const error = await reportIncidentAction(data)
    if (!error) done?.()
    return error
  }
  return (
    <OperationForm className="ow-form" action={save} successMessage={done ? undefined : 'Incident reported.'}>
      <label className="field">Incident type
        <input className="input" name="incidentType" placeholder="e.g. Road closure" required minLength={2} maxLength={80} />
      </label>
      <div className="field">Today’s trip (optional)
        <CustomSelect name="tripId" label="Affected trip" options={[
          { value: '', label: 'General report' },
          ...(services ?? []).map((trip) => ({ value: trip.id, label: formatTime(trip.time) + ' · ' + trip.name })),
        ]} />
        {!services && <p>Trip list unavailable. You can still file a general report.</p>}
      </div>
      <div role="group" aria-label="Severity" className="ow-severity">
        <input type="hidden" name="severity" value={level} />
        {levels.toReversed().map((value) => (
          <button key={value} type="button" aria-pressed={value === level} data-tone={value} onClick={() => setLevel(value)}>{value}</button>
        ))}
      </div>
      <label className="field">Description
        <textarea className="input" name="description" placeholder="What happened and where?" rows={4} minLength={5} maxLength={1000} required />
      </label>
      <button className="btn btn-primary" type="submit">Report incident</button>
    </OperationForm>
  )
}

function CaseDetails({ item, done, system, driver }: { driver?: boolean; item: IncidentItem; system?: boolean; done?: () => void }) {
  const [description, ...notes] = item.description.split('\nAction: ')
  async function update(data: FormData) {
    const error = await updateIncidentAction(data)
    if (!error) done?.()
    return error
  }
  return (
    <section className="hub-panel ow-detail" tabIndex={-1} id="incident-review" aria-label="Incident details">
      <div className="ow-case" data-tone={item.severity}>
        <div><TriangleAlert size={18} />{item.severity} severity<span>{item.status}</span></div>
        <h2>{item.incidentType}</h2>
        <p>{description}</p>
      </div>
      <dl className="ow-facts">
        <div><dt>Reported by</dt><dd>{item.reportedByName ?? 'Unknown reporter'}<small>{item.reportedByEmail}</small></dd></div>
        <div><dt>Reported at</dt><dd>{formatDateTime(item.createdAt)} PKT</dd></div>
        {item.routeName && <div><dt>{item.routeName}</dt><dd>{item.originName} → {item.destinationName}
          <small>{formatDate(item.serviceDate)} · {formatTime(item.departureTime)}</small></dd></div>}
        {item.bookingCode && <div><dt>Booking {item.bookingCode}</dt><dd>{item.studentName}<small>{item.studentNumber}</small></dd></div>}
      </dl>
      {system && <div className="ow-actions">
        <Link className="ow-link" href={'/admin/system?accountId=' + item.reportedByUserId}>Reporter account</Link>
        <Link className="ow-link" href={'/admin/audit?record=' + item.id}>Incident history</Link>
      </div>}
      {!!notes.length && <div className="ow-notes">
        <h3>Action notes</h3>
        <ol>{notes.map((note, index) => <li key={index}>{note}</li>)}</ol>
      </div>}
      {done ? <OperationForm action={update} className="ow-form">
        <input type="hidden" name="incidentId" value={item.id} />
        <div className="field">Incident status
          <CustomSelect name="status" label="Incident status" defaultValue={item.status} key={item.status} options={options(states)} />
        </div>
        <label className="field">Action note
          <textarea className="input" rows={2} name="notes" placeholder="Describe the action taken" maxLength={500} />
        </label>
        <button type="submit" className="btn btn-primary">Update status</button>
      </OperationForm> : <div className="ow-assignments">
        <p>Incident status is managed by the operator or college administrator.</p>
        {driver ? <Link className="ow-link" href="/driver">Driver dashboard</Link> :
          <Link className="ow-link" href="/admin/partner/shared-transport">View shared transport</Link>}
      </div>}
    </section>
  )
}

export function IncidentBoard({ driver, system, ongoingOnly, compose, partner, canReport, items, services, selected, clock, failed }: IncidentProps) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState(ongoingOnly ? 'ongoing' : 'all')
  const [status, setStatus] = useState('')
  const [order, setOrder] = useState('recent')
  const [id, setId] = useState(selected)
  const [message, setMessage] = useState('')
  const [session, setSession] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (system && selected) revealPanel('incident-review')
    if (compose) {
      if (dialog.current) dialog.current.showModal()
      else revealPanel('new-report')
    }
  }, [compose, selected, system])

  const ongoing = items.filter(active).length
  const results = items.filter((item) => {
    if (group !== 'all' && (group === 'ongoing') !== active(item)) return false
    if (status && status !== item.status) return false
    return [item.incidentType, item.routeName, item.description, item.severity, item.reportedByName, item.bookingCode, item.studentName]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase())
  })
  if (order === 'severity') results.sort((a, b) => levels.indexOf(a.severity) - levels.indexOf(b.severity))
  if (order === 'oldest') results.reverse()
  const missing = Boolean(id && id === selected && !items.some((item) => item.id === id))
  const current = missing ? undefined : results.find((item) => item.id === id) ?? results[0]

  function reset(value: string) {
    setId('')
    setStatus('')
    setGroup(value)
    setQuery('')
  }

  function reported() {
    dialog.current?.close()
    reset('all')
    setOrder('recent')
    setMessage('Incident reported.')
  }

  function updated(report: IncidentItem) {
    setStatus('')
    setGroup('all')
    setQuery('')
    setId(report.id)
    setMessage(report.incidentType + ' updated.')
  }

  return (
    <OperatorWorkspace title={system ? 'System incidents' : partner ? 'Partner incidents' : 'Transport incidents'} clock={clock} actions={canReport &&
      <div className="op-buttons">
        <button onClick={() => {
          if (!items.length) return revealPanel('new-report')
          setSession((value) => value + 1)
          dialog.current?.showModal()
        }}><Plus size={17} />New report</button>
      </div>
    }>
      {failed && <p role="alert">Unable to load incidents. Refresh to retry.</p>}
      {!failed && <Metrics selected={group} onSelect={reset} items={[
        { id: 'all', name: 'All reports', count: items.length, Icon: ClipboardList },
        { id: 'finished', name: 'Resolved or closed', count: items.length - ongoing, Icon: CheckCheck },
        { id: 'ongoing', name: 'In progress', count: ongoing, Icon: ShieldAlert },
      ]} />}
      {!!items.length && <Toolbar label="Search incidents" placeholder="Incident, severity, route or reporter" value={query} onChange={setQuery}>
        <CustomSelect label="Filter status" name="filter" value={status} onValueChange={(value) => { setStatus(value); setGroup('all') }}
          options={[{ value: '', label: 'All statuses' }, ...options(states)]} />
        <CustomSelect label="Sort incidents" name="order" value={order} onValueChange={setOrder}
          options={[{ value: 'recent', label: 'Newest first' }, { value: 'severity', label: 'Highest severity' }, { value: 'oldest', label: 'Oldest first' }]} />
      </Toolbar>}
      {missing && <p role="status">The linked report is unavailable in this queue.</p>}
      <Notice message={message} clear={() => setMessage('')} />
      <div className="ow-grid">
        <section aria-label="Incident queue" className="hub-panel ow-list">
          <div className="hub-row"><h2>Incident queue</h2><span>{results.length} of {items.length}</span></div>
          <QueueRows>
            {results.map((item) => (
              <QueueRow key={item.id} active={current?.id === item.id} name={item.incidentType}
                detail={item.routeName ?? item.reportedByName ?? 'General report'} icon={<ShieldAlert size={20} />}
                onClick={() => { setId(item.id); revealPanel('incident-review') }}>
                <span className="ow-badge" data-tone={item.severity}>{item.severity}</span>
                <span>{item.status}</span><time>{formatDateTime(item.createdAt)}</time>
              </QueueRow>
            ))}
          </QueueRows>
          {!items.length ? <div className="shift-empty ow-clear">
            <ShieldAlert size={48} /><h3>{failed ? 'Reports unavailable' : 'No incidents recorded'}</h3>
            <p>{system ? 'Reports from across the network will appear here.' : 'Reports for your routes will appear here.'}</p>
          </div> : !results.length && <NoResults label="reports" reset={() => reset('all')} />}
        </section>
        {current ? <CaseDetails driver={driver} system={system} key={current.id} item={current} done={partner || driver ? undefined : () => updated(current)} /> : items.length ? (
          <div className="hub-panel shift-empty">
            <ClipboardList size={30} />
            <h3>{missing ? 'Select a report to review' : 'No report selected'}</h3>
            <button onClick={() => reset('all')}>View all reports</button>
          </div>
        ) : canReport ? (
          <section className="hub-panel ow-detail" id="new-report" tabIndex={-1}>
            <h2>Report an incident</h2>
            <IncidentComposer services={services} done={reported} />
          </section>
        ) : <section className="hub-panel shift-empty">
          <ClipboardList size={32} /><h3>Service overview</h3>
          <Link className="ow-link" href="/admin/partner/shared-transport">View shared transport</Link>
        </section>}
      </div>
      {canReport && !!items.length && <dialog className="op-dialog hub-panel ow-dialog" ref={dialog} aria-labelledby="report-heading">
        <div className="hub-row">
          <h2 id="report-heading">Report an incident</h2>
          <button aria-label="Close report" onClick={() => dialog.current?.close()}><X size={18} /></button>
        </div>
        <IncidentComposer key={session} services={services} done={reported} />
      </dialog>}
    </OperatorWorkspace>
  )
}
