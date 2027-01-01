'use client'

import { useState } from 'react'
import { ArrowDownUp, MapPin } from 'lucide-react'
import { formatTime } from '@/lib/formatters'

type Stop = { id: string; sequenceNumber: number; name: string; scheduledArrivalTime: string | null }
export function StopSchedule({ stops }: { stops: Stop[] }) {
  const [reverse, setReverse] = useState(false)
  return (
    <section className="schedule">
      <div className="schedule-head">
        <h3>Stops and times</h3>
        {stops.length > 1 && (
          <button type="button" aria-pressed={reverse} onClick={() => setReverse(!reverse)}>
            <ArrowDownUp size={15} />
            {reverse ? 'Last stop first' : 'First stop first'}
          </button>
        )}
      </div>
      <ol>
        {(reverse ? [...stops].reverse() : stops).map((stop) => (
          <li key={stop.id}>
            <span>{stop.sequenceNumber}</span>
            <strong>{stop.name}</strong>
            <time>{formatTime(stop.scheduledArrivalTime)}</time>
          </li>
        ))}
      </ol>
      {!stops.length && (
        <p>
          <MapPin size={15} /> No scheduled stops available
        </p>
      )}
    </section>
  )
}
