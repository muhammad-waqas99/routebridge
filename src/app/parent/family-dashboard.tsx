'use client'

import { ArrowUpRight, BadgeCheck, BusFront, ChevronDown, ShieldCheck, Ticket, UsersRound } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { StatusOverview } from '@/components/layout/status-overview'
import { CustomSelect } from '@/components/ui/custom-select'
import { Disclosure } from '@/components/ui/disclosure'
import { SearchField } from '@/components/ui/search-field'
import type { FamilyData } from './family-data'
import { JourneyPanel } from './journey-panel'

function LinkedStudent({ student }: { student: FamilyData['student'] }) {
  return (
    <details className="hub-panel family-student">
      <summary>
        <span><UsersRound size={22} /></span>
        <div>
          <small>Linked student</small>
          <strong>{student.name} {student.verification === 'verified' && <BadgeCheck size={19} aria-label="Verified" />}</strong>
          <p>{student.college}</p>
        </div>
        <ChevronDown size={19} />
      </summary>
      <dl className="family-facts">
        <div><dt>Student number</dt><dd>{student.number}</dd></div>
        <div><dt>Email</dt><dd>{student.email}</dd></div>
        <div><dt>Verification</dt><dd>{student.verification}</dd></div>
        <div><dt>Relationship</dt><dd>{student.relationship}</dd></div>
      </dl>
    </details>
  )
}

interface DashboardProps {
  family: FamilyData | null
  today: string
  children: ReactNode
}

const icons = [Ticket, BusFront, ShieldCheck]
const empty = ['No bookings yet', 'No missed-bus requests', 'No linked incidents']

export function FamilyDashboard({ family, today, children }: DashboardProps) {
  const [selection, setSelection] = useState({ tab: 0, focus: '' })
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(4)
  const [booking, setBooking] = useState('')
  if (!family) return children

  const { tab } = selection
  const group = family.groups[tab]
  const statuses = [...new Set(group.items.map((item) => item.status))]
  const focus = statuses.includes(selection.focus) ? selection.focus : ''
  const term = query.trim().toLowerCase()
  const matches = group.items.filter((item) =>
    (!focus || item.status === focus) &&
    [item.title, item.subtitle, item.status.replaceAll('_', ' '), ...item.details.map(([, value]) => value)]
      .join(' ').toLowerCase().includes(term),
  )
  const Icon = icons[tab]

  function select(next: typeof selection) {
    setSelection(next)
    setQuery('')
    setLimit(4)
  }

  return (
    <>
      <div className="hub-grid family-summary">
        <JourneyPanel journeys={family.journeys} selected={booking} onChange={setBooking} today={today} />
        <div className="family-side">
          <LinkedStudent student={family.student} />
          <StatusOverview
            series={family.groups.map(({ label, items }) => ({ label, values: items.map((item) => item.status) }))}
            selection={{ tab, focus }}
            onSelect={select}
          />
        </div>
      </div>
      <div className="hub-grid family-lists">
        <section className="hub-panel family-activity" id="family-activity" aria-label="Trip activity">
          <div className="hub-row">
            <h2>Trip activity</h2>
            <span role="status">{matches.length} of {group.items.length}</span>
          </div>
          <div className="family-tabs" role="group" aria-label="Activity type">
            {family.groups.map(({ label }, index) => (
              <button key={label} aria-pressed={tab === index} onClick={() => select({ tab: index, focus: '' })}>
                {label}
              </button>
            ))}
          </div>
          {group.items.length > 0 && (
            <div className="family-tools">
              <SearchField label="Search activity" value={query} onChange={(value) => { setQuery(value); setLimit(4) }} />
              <CustomSelect
                name="Activity status" label="Activity status" value={focus}
                options={[{ value: '', label: 'All statuses' }, ...statuses.map((value) => ({
                  value, label: value.replaceAll('_', ' '),
                }))]}
                onValueChange={(value) => { setSelection({ tab, focus: value }); setLimit(4) }}
              />
            </div>
          )}
          {matches.slice(0, limit).map((item) => (
            <Disclosure
              className="family-record"
              key={item.id}
              label={
                <>
                  <Icon size={18} />
                  <span><strong>{item.title}</strong><small>{item.subtitle}</small></span>
                  <span className="family-state" data-state={item.status}>{item.status.replaceAll('_', ' ')}</span>
                </>
              }
            >
              <dl className="family-facts">
                {item.details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
              </dl>
              {item.bookingId && (
                <a href="#family-journeys" onClick={() => setBooking(item.bookingId ?? '')}>
                  {tab === 1 ? 'View replacement' : 'View journey'} <ArrowUpRight size={16} />
                </a>
              )}
            </Disclosure>
          ))}
          {!matches.length && (
            <div className="family-empty">
              <Icon size={27} />
              {group.items.length ? (
                <><p>No matching activity</p><button onClick={() => select({ tab, focus: '' })}>Clear filters</button></>
              ) : <p>{empty[tab]}</p>}
            </div>
          )}
          {matches.length > limit && <button className="hub-more" onClick={() => setLimit(limit + 4)}>Show more</button>}
        </section>
        {children}
      </div>
    </>
  )
}
