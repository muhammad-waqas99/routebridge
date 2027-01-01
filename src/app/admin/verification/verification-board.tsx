'use client'

import { BadgeCheck, Check, Clock3, GraduationCap, IdCard, Users, X } from 'lucide-react'
import { useState } from 'react'
import { reviewStudentVerification } from '@/app/actions/verification'
import { CustomSelect } from '@/components/ui/custom-select'
import { OperationForm } from '@/components/ui/operation-form'
import { formatDateTime } from '@/lib/formatters'
import { Metrics, NoResults, Notice, OperatorWorkspace, QueueRow, QueueRows, revealPanel, Toolbar, type ServiceClock } from '../../operator/workspace'
import type { Student } from '../college/records'

type Props = { students: Student[] | null; clock: ServiceClock }

export function StudentDecision({ student, done }: { student: Student; done?: () => void }) {
  async function save(data: FormData) {
    const error = await reviewStudentVerification(data)
    if (!error) done?.()
    return error
  }
  return (
    <OperationForm action={save} className="ow-actions">
      <input type="hidden" name="studentUserId" value={student.id} />
      <button className="btn btn-primary" name="status" value="verified"><Check size={16} />Approve</button>
      {student.status === 'pending' && <button className="btn btn-danger" name="status" value="rejected"><X size={16} />Reject</button>}
    </OperationForm>
  )
}

const filters = [
  { value: '', label: 'All statuses' }, { value: 'pending', label: 'Pending' },
  { value: 'verified', label: 'Verified' }, { value: 'rejected', label: 'Rejected' },
]

export function VerificationBoard({ students, clock }: Props) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState('pending')
  const [selected, setSelected] = useState('')
  const [message, setMessage] = useState('')
  const rows = students ?? []
  const matches = rows.filter((row) => (!status || status === row.status) &&
    [row.name, row.number, row.email].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name)
      if (sort === 'latest') return b.created.localeCompare(a.created)
      return Number(b.status === 'pending') - Number(a.status === 'pending')
    })
  const current = matches.find((row) => row.id === selected) ?? matches[0]

  function filter(value: string) {
    setStatus(value)
    setSelected('')
  }

  return (
    <OperatorWorkspace title="Student verification" clock={clock}>
      {!students ? <p role="alert">Could not load enrollment records. Check your college assignment and refresh.</p> : <>
        <Metrics selected={status} onSelect={(value) => { filter(value); setQuery('') }} items={[
          { id: '', name: 'All students', count: rows.length, Icon: Users },
          { id: 'verified', name: 'Verified', count: rows.filter((row) => row.status === 'verified').length, Icon: BadgeCheck },
          { id: 'pending', name: 'Pending review', count: rows.filter((row) => row.status === 'pending').length, Icon: Clock3 },
        ]} />
        <Toolbar label="Search students" placeholder="Name, email or student number" value={query} onChange={setQuery}>
          <CustomSelect name="status" label="Verification status" value={status} options={filters} onValueChange={filter} />
          <CustomSelect name="sort" label="Sort students" value={sort} onValueChange={(value) => { setSort(value); setSelected('') }}
            options={[{ value: 'pending', label: 'Pending first' }, { value: 'latest', label: 'Newest first' }, { value: 'name', label: 'Student name' }]} />
        </Toolbar>
        <Notice message={message} clear={() => setMessage('')} />
        <div className="ow-grid">
          <section className="hub-panel ow-list" aria-label="Student directory">
            <div className="hub-row"><h2>Enrollment</h2><span>{matches.length} of {rows.length}</span></div>
            <QueueRows>
              {matches.map((row) => (
                <QueueRow key={row.id} active={current?.id === row.id} name={row.name} detail={row.number}
                  icon={row.name.slice(0, 1)} onClick={() => { setSelected(row.id); revealPanel('student-review') }}>
                  <span className="ow-badge" data-tone={row.status}>{row.status}</span>
                  {row.created ? <time>{formatDateTime(row.created)}</time> : <span className="normal-case">{row.email}</span>}
                </QueueRow>
              ))}
            </QueueRows>
            {!rows.length ? <p>New signups from your college will appear here.</p> :
              !current && <NoResults label="students" reset={() => { filter(''); setQuery('') }} />}
          </section>
          {current ? (
            <article key={current.id} id="student-review" tabIndex={-1} className="hub-panel ow-detail">
              <div className="ow-ticket">
                <div><GraduationCap size={20} />Student record<span>{current.status}</span></div>
                <h2>{current.name}</h2>
                <p>{current.college}</p>
                <div><IdCard size={19} />{current.number}</div>
              </div>
              <dl className="ow-facts">
                <div><dt>Email address</dt><dd>{current.email}</dd></div>
                {current.created && <div><dt>Registered</dt><dd>{formatDateTime(current.created)}</dd></div>}
              </dl>
              {current.status === 'verified' ? <div className="ow-feedback ow-actions"><BadgeCheck size={19} />Transport access enabled</div> :
                ['pending', 'rejected'].includes(current.status) && <>
                  <p>Check the student number against college records. Approval enables transport access and notifies the student.</p>
                  <StudentDecision student={current} done={() => {
                    setStatus('')
                    setSelected(current.id)
                    setMessage('Verification updated for ' + current.name + '.')
                  }} />
                </>}
            </article>
          ) : <div className="hub-panel shift-empty"><IdCard size={38} /><h3>No student selected</h3></div>}
        </div>
      </>}
    </OperatorWorkspace>
  )
}
