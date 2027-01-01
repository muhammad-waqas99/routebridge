'use client'

import { useState } from 'react'
import { ChartNoAxesColumn, ChartPie } from 'lucide-react'

type Series = { label: string; values: string[] }
const colors = [
  'var(--chart-blue)',
  'var(--chart-green)',
  'var(--chart-pink)',
  '#f5a517',
  '#9865ed',
  '#3c9399',
  '#e06549',
  '#89949c',
]

type Selection = { tab: number; focus: string }

interface StatusOverviewProps {
  series: Series[]
  selection?: Selection
  onSelect?: (selection: Selection) => void
}

export function StatusOverview({ series, selection, onSelect }: StatusOverviewProps) {
  const [localSelection, setSelection] = useState({ tab: 0, focus: '' })
  const { tab, focus } = selection ?? localSelection
  const select = onSelect ?? setSelection
  const [percentage, setPercentage] = useState(false)
  const current = series[tab]
  const total = current.values.length
  const counts = new Map<string, number>()
  for (const value of current.values) counts.set(value, (counts.get(value) ?? 0) + 1)
  const entries = Array.from(counts.entries()).sort(([a], [b]) => a.localeCompare(b))
  const selected = counts.get(focus)
  const display = (count: number) => (percentage && total ? Math.round((count / total) * 100) + '%' : count)
  return (
    <section className="status-board" aria-label="Status breakdown">
      <div className="status-controls">
        <div className="switch-row">
          {series.map(({ label }, index) => (
            <button
              key={label}
              type="button"
              aria-pressed={tab === index}
              onClick={() => select({ tab: index, focus: '' })}
            >
              <span>{label}</span>
              <strong>{series[index].values.length}</strong>
              <i aria-hidden="true" style={{ backgroundColor: colors[index] }} />
            </button>
          ))}
        </div>
      </div>
      <div className="status-caption">
        <h2>{current.label} breakdown</h2>
        <button
          type="button"
          className="metric-toggle"
          aria-pressed={percentage}
          onClick={() => setPercentage(!percentage)}
        >
          {percentage ? <ChartPie size={17} /> : <ChartNoAxesColumn size={17} />}{' '}
          {percentage ? 'Percent' : 'Count'}
        </button>
      </div>
      <div className="status-data">
        <div className="status-wheel">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="51" stroke="var(--surface-soft)" />
            {entries.map(([key, count], index) => {
              const offset = (entries.slice(0, index).reduce((sum, entry) => sum + entry[1], 0) / total) * 100
              const share = (count / total) * 100
              const gap = entries.length === 1 ? 0 : Math.min(0.8, share / 4)
              return (
                <circle
                  key={key}
                  cx="60"
                  cy="60"
                  r="51"
                  pathLength="100"
                  stroke={colors[index % colors.length]}
                  strokeDasharray={String(share - gap) + ' 100'}
                  strokeDashoffset={-offset}
                  opacity={selected && key !== focus ? 0.2 : 1}
                />
              )
            })}
          </svg>
          <strong aria-live="polite">{display(selected ?? total)}</strong>
          <span>{selected ? focus.replaceAll('_', ' ') : 'Total'}</span>
        </div>
        <div className="status-bars">
          {!total && <p>No records in this view yet.</p>}
          {entries.map(([key, count], index) => (
            <button
              type="button"
              key={key}
              aria-pressed={key === focus}
              onClick={() => select({ tab, focus: key === focus ? '' : key })}
            >
              <span>{key.replaceAll('_', ' ')}</span>
              <strong>{display(count)}</strong>
              <i>
                <b
                  style={{
                    width: (count / total) * 100 + '%',
                    backgroundColor: colors[index % colors.length],
                  }}
                />
              </i>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
