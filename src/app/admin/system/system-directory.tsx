'use client'

import { ArrowUpRight, Building2, BusFront, Handshake, History, ShieldCheck, TriangleAlert, UserRound, UserRoundCheck, UserRoundMinus } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { updateAccountStatus } from '@/app/actions/operations'
import { StatusOverview } from '@/components/layout/status-overview'
import { CustomSelect } from '@/components/ui/custom-select'
import { OperationForm } from '@/components/ui/operation-form'
import { ShuttleScene } from '../../bookings/shuttle-scene'
import { NoResults, Notice, QueueRow, QueueRows, revealPanel, Toolbar } from '../../operator/workspace'
import type { Directory, DirectoryEntry } from './directory'

const icons = [UserRound, Building2, BusFront, Handshake]
const labels = ['Email', 'College code', 'Operator owner', 'Partner college']
const access = [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }]
const display = (value: string) => value.replaceAll('_', ' ')

type DetailProps = {
  viewer: string
  row: DirectoryEntry
  tab: number
  saved: (message: string) => void
  openAccount: (id: string) => void
}

function RecordDetails({ viewer, row, tab, saved, openAccount }: DetailProps) {
  const ownerId = row.ownerId
  const active = row.status === 'active'
  const [next, setNext] = useState(String(active))
  const Icon = icons[tab]
  async function update(data: FormData) {
    const result = await updateAccountStatus(data)
    if ('error' in result) return result.error
    saved(row.name + ' · ' + result.message)
  }
  return (
    <article id="record-details" tabIndex={-1} className="hub-panel ow-detail" aria-label="Directory details">
      <div className="ow-ticket">
        <div><Icon size={18} />{tab === 0 ? display(row.group) : ['Account', 'College', 'Operator', 'Partnership'][tab]}
          <span>{row.status}</span></div>
        <h2>{row.name}</h2>
        <div>{labels[tab]} · {row.detail}</div>
      </div>
      {row.affiliation && <dl className="ow-facts"><div><dt>College</dt><dd>{row.affiliation}</dd></div></dl>}
      {tab === 0 && (row.id === viewer ? <p>You’re signed in with this account. Your own access is protected.</p> :
        <OperationForm action={update} className="ow-form">
          <input type="hidden" name="userId" value={row.id} />
          <div className="field">Account status
            <CustomSelect name="isActive" label="Account status" value={next} onValueChange={setNext} options={access} />
          </div>
          {next !== String(active) && <p>{active ? 'This account will lose access to RouteBridge.' : 'This account will regain access to RouteBridge.'}</p>}
          <button type="submit" className="btn btn-primary" disabled={next === String(active)}>Update</button>
        </OperationForm>)}
      {ownerId && <button className="ow-link" onClick={() => openAccount(ownerId)}>Open owner account <ArrowUpRight size={16} /></button>}
      <Link className="ow-link" href={'/admin/audit?record=' + row.id}><History size={16} />View related activity</Link>
    </article>
  )
}

type Props = { directory: Directory; initial: string; viewer: string; incidents: number | null }

export function SystemDirectory({ directory, initial, viewer, incidents }: Props) {
  const [tab, setTab] = useState(0)
  const [focus, setFocus] = useState('')
  const [status, setStatus] = useState('')
  const [term, setTerm] = useState('')
  const [id, setId] = useState(initial)
  const [notice, setNotice] = useState('')
  const [order, setOrder] = useState('name')
  const accounts = directory[0].entries
  const active = accounts?.filter((row) => row.status === 'active').length
  const { label, entries } = directory[tab]
  const groups = [...new Set(entries?.map((item) => item.group))].sort()
  const rows = (entries ?? []).filter((item) => (!focus || focus === item.group) && (!status || status === item.status) &&
    [item.name, item.detail, item.group, display(item.group), item.affiliation].join(' ').toLowerCase().includes(term.trim().toLowerCase()))
  if (order === 'inactive') rows.sort((a, b) => b.status.localeCompare(a.status))
  if (order === 'reverse') rows.reverse()
  const missing = !!id && id === initial && !accounts?.some((item) => item.id === id)
  const current = missing ? null : rows.find((entry) => entry.id === id) ?? rows[0]
  const Icon = icons[tab]

  useEffect(() => {
    if (initial) revealPanel('record-details')
  }, [initial])

  function choose(section: number, group = '', filter = '') {
    setTab(section)
    setFocus(group)
    setStatus(filter)
    setTerm('')
    setId('')
    setOrder('name')
  }

  function review(filter: string) {
    choose(0, '', filter)
    revealPanel('accounts')
  }

  return (
    <>
      <div className="ow-queues access-queues">
        <button aria-pressed={status === 'active'} onClick={() => review('active')}>
          <UserRoundCheck size={20} />Active accounts<strong>{active ?? '—'}</strong>
        </button>
        <button aria-pressed={status === 'inactive'} onClick={() => review('inactive')}>
          <UserRoundMinus size={20} />Inactive accounts<strong>{accounts && active != null ? accounts.length - active : '—'}</strong>
        </button>
        <Link href="/admin/incidents?group=ongoing"><TriangleAlert size={20} />Open incidents<strong>{incidents ?? '—'}</strong></Link>
      </div>
      <div className="hub-grid op-dispatch">
        <section className="hub-panel shift-card">
          <div className="hub-row"><h2>Network access</h2><ShieldCheck size={21} /></div>
          <div className="shift-banner">
            <span>Platform directory</span>
            <h3>{accounts?.length ?? '—'} accounts</h3>
            <p>{new Set(accounts?.map((row) => row.group)).size} roles</p>
            <ShuttleScene />
          </div>
          {accounts && active != null && <div className="access-share">
            <div className="hub-row"><h3>Active access</h3><strong>{accounts.length ? Math.round(active * 100 / accounts.length) : 0}%</strong></div>
            <div className="access-track"><i style={{ width: active * 100 / (accounts.length || 1) + '%' }} /></div>
            <div className="hub-row">
              <span>{active} of {accounts.length} accounts</span>
              <button className="ow-link" onClick={() => review('')}>Manage access <ArrowUpRight size={16} /></button>
            </div>
          </div>}
        </section>
        <div className="op-breakdown">
          <StatusOverview selection={{ tab, focus }} onSelect={(value) => choose(value.tab, value.focus)}
            series={directory.map((section) => ({
              label: section.label, values: section.entries?.map((row) => row.group) ?? [],
            }))} />
        </div>
      </div>
      <div className="hub-row" id="accounts" tabIndex={-1}>
        <h2>{status ? (status === 'active' ? 'Active accounts' : 'Inactive accounts') : label}</h2>
        <button className="ow-link" onClick={() => choose(tab)}>Reset filters</button>
      </div>
      <Toolbar label={'Search ' + label.toLowerCase()} value={term} onChange={(value) => { setTerm(value); setId('') }}
        placeholder={tab === 0 ? 'Name, email, college or role' : 'Search ' + label.toLowerCase()}>
        <CustomSelect label={tab === 0 ? 'Account role' : 'Filter status'} name="group" value={focus}
          onValueChange={(value) => { setFocus(value); setId('') }}
          options={[{ value: '', label: tab === 0 ? 'All roles' : 'All statuses' }, ...groups.map((value) => ({ value, label: display(value) }))]} />
        <CustomSelect label="Directory order" name="order" value={order} onValueChange={setOrder} options={[
          { value: 'name', label: tab === 3 ? 'Newest first' : 'Name A–Z' },
          { value: 'reverse', label: tab === 3 ? 'Oldest first' : 'Name Z–A' },
          ...(tab === 0 ? [{ value: 'inactive', label: 'Inactive first' }] : []),
        ]} />
      </Toolbar>
      {notice && <div tabIndex={-1} id="directory-notice"><Notice message={notice} clear={() => setNotice('')} /></div>}
      {!entries ? <p role="alert">{label} unavailable. Refresh to try again.</p> :
        !rows.length ? <section className="hub-panel"><NoResults label={label.toLowerCase()} reset={() => choose(tab)} /></section> :
        <div className="ow-grid">
          <section className="hub-panel ow-list">
            <div className="hub-row"><h2>Directory</h2><span>{rows.length} of {entries.length}</span></div>
            <QueueRows key={[tab, focus, term, status, order].join(':')}>
              {rows.map((row) => <QueueRow key={row.id} active={current?.id === row.id} name={row.name} detail={row.detail}
                icon={<Icon size={19} />} onClick={() => { setId(row.id); revealPanel('record-details') }}>
                <span>{tab === 0 ? display(row.group) : labels[tab]}</span>
                <span className="ow-badge" data-tone={row.status}>{row.status}</span>
              </QueueRow>)}
            </QueueRows>
          </section>
          {current ? <RecordDetails key={current.id + current.status} row={current} viewer={viewer} tab={tab}
            openAccount={(account) => { choose(0); setId(account); revealPanel('record-details') }}
            saved={(message) => { setNotice(message); setStatus(''); setId(current.id); revealPanel('directory-notice') }} /> :
            <p role="status">The linked account is unavailable. Select another account.</p>}
        </div>}
    </>
  )
}
