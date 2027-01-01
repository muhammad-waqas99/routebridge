'use client'

import { ArrowUpRight, History, LayoutGrid, ShieldAlert, TriangleAlert } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import type { NotificationItem } from '@/lib/supabase/operations'
import { OperatorWorkspace, type ServiceClock } from '../operator/workspace'
import { Inbox } from './inbox'

type Props = {
  items: NotificationItem[]
  clock: ServiceClock
  failed: boolean
  hasOlder: boolean
  ongoing: number | null
}

export function SystemInbox({ items, clock, failed, hasOlder, ongoing }: Props) {
  const [onlyReports, setOnlyReports] = useState(false)
  const reports = items.filter((item) => item.type.includes('incident'))
  const filtered = onlyReports && !!reports.length
  return (
    <OperatorWorkspace title="Notifications" clock={clock} className="notification-center driver-notices"
      actions={<div className="op-buttons"><Link href="/admin/system"><LayoutGrid size={17} />System overview</Link></div>}>
      <div className="ow-queues">
        <Link href="/admin/incidents?group=ongoing"><TriangleAlert size={19} /><span>Open incidents</span><strong>{ongoing ?? '—'}</strong><ArrowUpRight size={16} /></Link>
        <Link href="/admin/audit"><History size={19} /><span>Audit activity</span><ArrowUpRight size={16} /></Link>
        <button disabled={!reports.length} aria-pressed={filtered} onClick={() => setOnlyReports(!filtered)}>
          <ShieldAlert size={19} /><span>Incident updates</span><strong>{failed ? '—' : reports.length}</strong>
        </button>
      </div>
      {ongoing == null && <p role="alert">Incident details unavailable. Refresh to retry.</p>}
      {filtered && <div className="hub-row"><p>Showing incident updates</p>
        <button className="ow-link" onClick={() => setOnlyReports(false)}>Show all updates</button>
      </div>}
      <Inbox key={filtered ? 'reports' : 'all'} role="super_admin" items={filtered ? reports : items} failed={failed} hasOlder={hasOlder} />
    </OperatorWorkspace>
  )
}
