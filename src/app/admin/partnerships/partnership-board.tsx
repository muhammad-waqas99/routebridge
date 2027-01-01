'use client'

import { ArrowDownLeft, ArrowRight, ArrowUpRight, Building2, Clock3, Handshake, Link2, Plus, X } from 'lucide-react'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { decidePartnershipAction, requestPartnershipAction } from '@/app/actions/operations'
import { CustomSelect } from '@/components/ui/custom-select'
import { OperationForm } from '@/components/ui/operation-form'
import { formatDateTime } from '@/lib/formatters'
import { Metrics, NoResults, Notice, OperatorWorkspace, QueueRow, QueueRows, revealPanel, Toolbar, type ServiceClock } from '../../operator/workspace'
import type { Agreement, Agreements } from '../college/records'
import './partnerships.css'

export function RequestPartnership({ data }: { data: Agreements }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [sent, setSent] = useState('')
  async function request(form: FormData) {
    const error = await requestPartnershipAction(form)
    if (!error) setSent(data.partners.find((row) => row.value === form.get('partnerCollegeId'))?.label ?? 'partner college')
    return error
  }
  return (
    <div className="op-buttons">
      <button onClick={() => { setSent(''); dialog.current?.showModal() }}><Plus size={18} />New partnership</button>
      <dialog ref={dialog} className="op-dialog hub-panel ow-dialog" aria-labelledby="request-partner">
        <div className="hub-row">
          <h2 id="request-partner">Request partnership</h2>
          <button aria-label="Close partnership request" onClick={() => dialog.current?.close()}><X size={18} /></button>
        </div>
        {sent ? <p role="status">Request sent to {sent}. Their administrator can now review it.</p> :
          data.partners.length ? <OperationForm action={request} className="ow-form">
            <input type="hidden" name="sourceCollegeId" value={data.collegeId} />
            <p>Choose a verified college to request shared transport access.</p>
            <CustomSelect label="Partner college" name="partnerCollegeId" options={data.partners} placeholder="Select partner college" required />
            <button type="submit" className="btn btn-primary">Send request</button>
          </OperationForm> : <p>No new verified colleges available. Active and pending partnerships are already listed.</p>}
      </dialog>
    </div>
  )
}

export function AgreementDecision({ item, done }: { item: Agreement; done?: () => void }) {
  if (item.pending && item.direction === 'Outgoing') return <p>Waiting for {item.name} to respond.</p>
  if (!item.pending && !['active', 'suspended'].includes(item.status)) return null
  async function save(data: FormData) {
    const error = await decidePartnershipAction(data)
    if (!error) done?.()
    return error
  }
  return (
    <OperationForm action={save} className="ow-actions" successMessage={done ? undefined : "Partnership updated."}>
      <input type="hidden" name="partnershipId" value={item.id} />
      {item.pending ? <>
        <button className="btn btn-primary" name="decision" value="approve">Approve</button>
        <button className="btn btn-danger" name="decision" value="reject">Reject</button>
      </> : <>
        <CustomSelect key={item.status} label="Partnership decision" name="decision" defaultValue="approve" options={[
          { value: 'approve', label: 'Approve' }, { value: 'reject', label: 'Reject' }, { value: 'suspend', label: 'Suspend' },
        ]} />
        <button type="submit" className="btn btn-primary">Update</button>
      </>}
    </OperationForm>
  )
}

export function PartnerDecision({ item, done }: { item: Agreement; done?: () => void }) {
  const [confirm, setConfirm] = useState(false)
  if (item.direction !== 'Incoming') return <p>Only the receiving college can review this request.</p>
  if (item.pending) return <AgreementDecision item={item} done={done} />
  if (item.status !== 'active') return null
  if (!confirm) return <button className="btn btn-danger" onClick={() => setConfirm(true)}>Suspend partnership</button>

  async function suspend(data: FormData) {
    const message = await decidePartnershipAction(data)
    if (!message) {
      setConfirm(false)
      done?.()
    }
    return message
  }

  return (
    <OperationForm action={suspend} className="ow-form">
      <input type="hidden" name="partnershipId" value={item.id} />
      <input type="hidden" name="decision" value="suspend" />
      <p>Students from {item.name} will lose access to new rides under this agreement.</p>
      <div className="ow-actions">
        <button type="submit" className="btn btn-danger">Confirm suspension</button>
        <button type="button" className="btn" onClick={() => setConfirm(false)}>Cancel</button>
      </div>
    </OperationForm>
  )
}

type BoardProps = {
  agreements: Agreements | null
  clock: ServiceClock
  partner?: boolean
  initialId?: string
  initialGroup?: string
}

export function PartnershipBoard({ agreements, clock, partner, initialId = '', initialGroup = 'all' }: BoardProps) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState(initialGroup)
  const [direction, setDirection] = useState('')
  const [order, setOrder] = useState('review')
  const [selected, setSelected] = useState(initialId)
  const [message, setMessage] = useState('')
  const records = agreements?.records ?? []
  const matches = records.filter((row) => {
    if (direction && row.direction !== direction) return false
    if (group === 'pending' ? !row.pending : group !== 'all' && row.status !== group) return false
    return [row.name, row.campus, row.status].join(' ').toLowerCase().includes(query.toLowerCase().trim())
  }).sort((a, b) => {
    if (order === 'name') return a.name.localeCompare(b.name)
    if (order === 'old') return a.requested.localeCompare(b.requested)
    return Number(b.pending && b.direction === 'Incoming') - Number(a.pending && a.direction === 'Incoming')
  })
  const Decision = partner ? PartnerDecision : AgreementDecision
  const missing = selected && selected === initialId && !records.some((row) => row.id === selected)
  const item = missing ? undefined : matches.find((row) => row.id === selected) ?? matches[0]
  function reset(value: string) {
    setSelected('')
    setGroup(value)
    setDirection('')
    setQuery('')
  }
  return (
    <OperatorWorkspace title={partner ? 'Partnerships' : 'College partnerships'} clock={clock} actions={partner ?
      <div className="op-buttons"><Link href="/admin/partner/shared-transport">Shared transport <ArrowUpRight size={17} /></Link></div> :
      agreements && <RequestPartnership data={agreements} />}>
      {!agreements ? <p role="alert">Partnerships unavailable. Refresh to retry.</p> : <>
        <Metrics selected={group} onSelect={reset} items={[
          { id: 'all', name: 'Agreements', count: records.length, Icon: Building2 },
          { id: 'active', name: 'Active', count: records.filter((row) => row.status === 'active').length, Icon: Handshake },
          { id: 'pending', name: 'Pending', count: records.filter((row) => row.pending).length, Icon: Clock3 },
        ]} />
        <Toolbar label="Search agreements" placeholder="College name or status" value={query} onChange={setQuery}>
          <CustomSelect name="direction" label="Request direction" value={direction} onValueChange={setDirection}
            options={[{ value: '', label: 'All directions' }, { value: 'Incoming', label: 'Incoming' }, { value: 'Outgoing', label: 'Outgoing' }]} />
          <CustomSelect name="sort" label="Sort agreements" value={order} onValueChange={setOrder}
            options={[{ value: 'review', label: 'Needs decision' }, { value: 'old', label: 'Oldest first' }, { value: 'name', label: 'College name' }]} />
        </Toolbar>
        {missing && <p role="status">The linked agreement is unavailable. Select a college to continue.</p>}
        <Notice message={message} clear={() => setMessage('')} />
        <div className="ow-grid">
          <section className="hub-panel ow-list" aria-label="Partner colleges">
            <div className="hub-row"><h2>Partner colleges</h2><span>{matches.length} of {records.length}</span></div>
            <QueueRows>
              {matches.map((row) => (
                <QueueRow key={row.id} active={row.id === item?.id} name={row.name} detail={row.direction + ' agreement'}
                  icon={row.direction === 'Incoming' ? <ArrowDownLeft /> : <ArrowUpRight />}
                  onClick={() => { setSelected(row.id); revealPanel('agreement') }}>
                  <span className="ow-badge" data-tone={row.status}>{row.status}</span><time>{formatDateTime(row.requested)}</time>
                </QueueRow>
              ))}
            </QueueRows>
            {!records.length ? <p>{partner ? 'Incoming college requests will appear here.' : 'Use New partnership to contact another college.'}</p> :
              !matches.length && <NoResults label="agreements" reset={() => reset('all')} />}
          </section>
          {item ? <article key={item.id} className="hub-panel ow-detail" id="agreement" tabIndex={-1}>
            <div className="hub-row">
              <h2>{item.direction} agreement</h2>
              <span className="ow-badge" data-tone={item.status}>{item.status}</span>
            </div>
            <div className="partner-path">
              <div><Building2 size={25} /><small>Requested by</small>
                <strong>{item.direction === 'Outgoing' ? item.campus : item.name}</strong>
              </div>
              <ArrowRight size={21} />
              <div><Building2 size={25} /><small>Sent to</small>
                <strong>{item.direction === 'Outgoing' ? item.name : item.campus}</strong>
              </div>
            </div>
            <div className="ow-assignments">
              <h3>Shared transport access</h3>
              <p>Requested {formatDateTime(item.requested)}</p>
              {partner && <dl className="ow-facts">
                <div><dt>Route coverage</dt><dd>{item.allowedRoutes.length ? item.allowedRoutes.length + ' selected' : 'All eligible routes'}</dd></div>
                <div><dt>Expires</dt><dd>{item.expires ? formatDateTime(item.expires) : 'No expiry date'}</dd></div>
              </dl>}
              {item.status === 'active' ? <Link className="ow-link" href={partner ?
                '/admin/partner/shared-transport?agreementId=' + item.id : '/admin/routes'}>
                <Link2 size={18} />{partner ? 'View shared routes' : 'Review college routes'} <ArrowUpRight size={16} /></Link> :
                <p>Route sharing requires an active agreement.</p>}
              <Decision key={item.status} item={item} done={() => { reset('all'); setSelected(item.id); setMessage('Updated agreement with ' + item.name + '.') }} />
            </div>
          </article> : <div className="hub-panel shift-empty"><Handshake size={40} /><h3>No agreement selected</h3></div>}
        </div>
      </>}
    </OperatorWorkspace>
  )
}
