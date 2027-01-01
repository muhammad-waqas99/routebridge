'use client'

import { ArrowUpRight, BellRing, Handshake, Ticket, TriangleAlert } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import type { NotificationItem } from '@/lib/supabase/operations'
import { OperatorWorkspace, type ServiceClock } from '../operator/workspace'
import { Inbox } from './inbox'

type Props = {
  role: 'operator' | 'college_admin' | 'partner_admin'
  clock: ServiceClock
  items: NotificationItem[]
  requests: number | null
  incidents: number | null
  failed: boolean
  hasOlder: boolean
}

export function OperatorInbox({ role, clock, items, requests, incidents, failed, hasOlder }: Props) {
  const partner = role === 'partner_admin'
  const [actionOnly, setActionOnly] = useState(false)
  const pending = items.filter((item) => item.data.needsAction)
  const filtered = actionOnly && pending.length > 0

  return (
    <OperatorWorkspace title="Notifications" clock={clock} className="notification-center driver-notices"
      actions={partner ? <div className="op-buttons">
        <Link href="/admin/partner/shared-transport">Shared transport <ArrowUpRight size={16} /></Link>
      </div> : role === 'college_admin' && <div className="op-buttons">
        <Link href="/admin/college#emergency-queue">Emergency approvals <ArrowUpRight size={16} /></Link>
      </div>}>
      <div className="ow-queues">
        <Link href={partner ? '/admin/partner/partnership?status=pending' : '/admin/requests'}>
          {partner ? <Handshake size={20} /> : <Ticket size={20} />}<span>{partner ? 'Pending agreements' : 'Booking requests'}</span><strong>{requests ?? '—'}</strong><ArrowUpRight size={17} /></Link>
        <Link href="/admin/incidents"><TriangleAlert size={20} /><span>Open incidents</span><strong>{incidents ?? '—'}</strong><ArrowUpRight size={17} /></Link>
        <button aria-pressed={filtered} disabled={!pending.length} onClick={() => setActionOnly(!filtered)}>
          <BellRing size={20} /><span>Needs action</span><strong>{pending.length}</strong>
        </button>
      </div>
      {(requests === null || incidents === null) && <p role="alert">Some linked records are unavailable. Refresh to retry.</p>}
      {filtered && <div className="hub-row"><p>Showing updates that still need your attention.</p>
        <button className="ow-link" onClick={() => setActionOnly(false)}>Show all updates</button></div>}
      <Inbox key={filtered ? 'pending' : 'all'} items={filtered ? pending : items} role={role} failed={failed} hasOlder={hasOlder} />
    </OperatorWorkspace>
  )
}
