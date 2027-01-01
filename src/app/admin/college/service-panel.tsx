'use client'

import { BusFront, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react'
import { useState } from 'react'
import { CustomSelect } from '@/components/ui/custom-select'
import { formatTime } from '@/lib/formatters'
import { ShuttleScene } from '../../bookings/shuttle-scene'
import type { TodayServices } from '../../operator/services'
import { SeatLoad } from '../../operator/workspace'

export function ServicePanel({ services, time }: { services: TodayServices; time: string }) {
  const [selected, setSelected] = useState('')
  const [filter, setFilter] = useState('')
  const rows = (services ?? []).filter((row) => !filter || row.status === filter)
  const statuses = [...new Set((services ?? []).map((row) => row.status))]
  const current = rows.find((row) => row.id === selected) ??
    rows.find((row) => ['in_progress', 'boarding'].includes(row.status)) ??
    rows.find((row) => row.time >= time && row.status === 'scheduled') ?? rows[0]
  const index = rows.indexOf(current)

  function step(delta: number) {
    setSelected(rows[(index + delta + rows.length) % rows.length].id)
  }

  return (
    <section className="hub-panel shift-card" aria-label="Campus departures">
      <div className="hub-row">
        <h2>Today’s trips</h2>
        {current && <div className="shift-step">
          <button aria-label="Previous departure" disabled={rows.length < 2} onClick={() => step(-1)}><ChevronLeft size={18} /></button>
          {index + 1} / {rows.length}
          <button aria-label="Next departure" disabled={rows.length < 2} onClick={() => step(1)}><ChevronRight size={18} /></button>
        </div>}
      </div>
      {!!services?.length && <div className="op-pickers">
        <CustomSelect label="Trip status" name="tripStatus" value={filter} onValueChange={(value) => { setSelected(''); setFilter(value) }}
          options={[{ value: '', label: 'All trips' }, ...statuses.map((value) => ({
            value, label: (value.charAt(0).toUpperCase() + value.slice(1)).replaceAll('_', ' '),
          }))]} />
        <CustomSelect label="Select departure" name="trip" value={current?.id ?? ''} onValueChange={setSelected}
          options={rows.map((row) => ({ value: row.id, label: formatTime(row.time) + ' · ' + row.name }))} />
      </div>}
      {current ? <>
        <div className="shift-banner" aria-live="polite">
          <span>{current.status.replaceAll('_', ' ')}</span>
          <h3>{current.name}</h3>
          <p><Clock3 size={16} />{formatTime(current.time)} PKT</p>
          <ShuttleScene />
        </div>
        {current.total != null && current.reserved != null ?
          <SeatLoad reserved={current.reserved} total={current.total} /> : <p>Seat count unavailable.</p>}
      </> : <div className="shift-empty"><BusFront size={34} /><h3>{!services ? 'Trips unavailable' : 'No trips scheduled today'}</h3>
        {filter && <button onClick={() => setFilter('')}>Show all trips</button>}
      </div>}
    </section>
  )
}
