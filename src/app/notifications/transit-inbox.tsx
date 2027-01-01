'use client'

import { ArrowUpRight, Bell, MapPin, Route } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import type { NotificationItem } from '@/lib/supabase/operations'
import { OperatorWorkspace, type ServiceClock } from '../operator/workspace'
import { Inbox } from './inbox'

const topics = [
  { id: '', label: 'All updates', Icon: Bell },
  { id: 'public_route', label: 'Route changes', Icon: Route },
  { id: 'public_stop', label: 'Stop changes', Icon: MapPin },
]

export function TransitInbox({ clock, items, failed }: { clock: ServiceClock; items: NotificationItem[]; failed: boolean }) {
  const [topic, setTopic] = useState('')
  const recent = items.slice(0, 50)
  const selected = recent.filter((item) => item.type.startsWith(topic))
  return (
    <OperatorWorkspace title="Notifications" clock={clock} className="notification-center driver-notices"
      actions={<div className="op-buttons">
        <Link href="/admin/public-transport">Manage routes <ArrowUpRight size={16} /></Link>
      </div>}>
      <div className="ow-queues">
        {topics.map(({ id, label, Icon }) => (
          <button key={id} disabled={failed} aria-pressed={topic === id} onClick={() => setTopic(id)}>
            <Icon size={19} /><span>{label}</span>
            <strong>{failed ? '—' : recent.filter((item) => item.type.startsWith(id)).length}</strong>
          </button>
        ))}
      </div>
      {topic && !selected.length && !failed ? <section className="inbox-empty">
        <MapPin size={30} /><h2>No recent {topic === 'public_route' ? 'route' : 'stop'} changes</h2>
        <button onClick={() => setTopic('')}>Show all updates</button>
      </section> : <Inbox key={topic} role="public_transport_admin" items={selected} failed={failed} hasOlder={items.length > 50} />}
    </OperatorWorkspace>
  )
}
