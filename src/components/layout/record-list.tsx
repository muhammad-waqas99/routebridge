'use client'

import { Fragment, useState, type ReactNode } from 'react'

import { CustomSelect } from '@/components/ui/custom-select'
import { SearchField } from '@/components/ui/search-field'

type RecordEntry = {
  id: string
  keywords: string
  group?: string | null
  sort?: Record<string, number | null>
  content: ReactNode
}

export function RecordList({
  entries,
  label,
  pageSize,
}: {
  entries: RecordEntry[]
  label: string
  pageSize?: number
}) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const [limit, setLimit] = useState(pageSize)
  const [order, setOrder] = useState('')
  const orders = Object.keys(entries[0]?.sort ?? {})
  const groups = Array.from(new Set(entries.flatMap((entry) => (entry.group ? [entry.group] : [])))).sort()
  const group = groups.includes(selected) ? selected : ''
  const term = query.trim().toLowerCase()
  const results = entries.filter(
    (entry) => (!group || group === entry.group) && entry.keywords.toLowerCase().includes(term),
  )

  if (order) results.sort((a, b) => (a.sort?.[order] ?? Infinity) - (b.sort?.[order] ?? Infinity))
  const chips = groups.length > 1 && groups.length <= 4
  return (
    <>
      {chips && (
        <div className="status-filters">
          <button type="button" aria-pressed={!group} onClick={() => setSelected('')}>
            All <span>{entries.length}</span>
          </button>
          {groups.map((key) => (
            <button
              type="button"
              key={key}
              aria-pressed={group === key}
              onClick={() => setSelected(key === group ? '' : key)}
            >
              {key.replaceAll('_', ' ')} <span>{entries.filter((entry) => entry.group === key).length}</span>
            </button>
          ))}
        </div>
      )}
      {(entries.length > 1 || query) && (
        <div className="record-tools">
          <SearchField label={'Search ' + label} value={query} onChange={setQuery} />
          {orders.length > 0 && (
            <CustomSelect
              name="order"
              label={'Sort ' + label}
              value={order}
              onValueChange={setOrder}
              options={[
                { value: '', label: 'Default order' },
                ...orders.map((value) => ({ value, label: value })),
              ]}
            />
          )}
          {!chips && groups.length > 1 && (
            <CustomSelect
              name={'Filter ' + label}
              label={'Filter ' + label}
              value={group}
              onValueChange={setSelected}
              options={[
                { value: '', label: 'All ' + label },
                ...groups.map((value) => ({ value, label: value.replaceAll('_', ' ') })),
              ]}
            />
          )}
          <span role="status">
            {results.length} of {entries.length}
          </span>
        </div>
      )}
      {results.slice(0, limit).map((entry) => (
        <Fragment key={entry.id}>{entry.content}</Fragment>
      ))}
      {pageSize && limit && results.length > limit && (
        <button
          type="button"
          className="btn btn-secondary show-more"
          onClick={() => setLimit(limit + pageSize)}
        >
          Show more {label} ({results.length - limit} remaining)
        </button>
      )}
      {!results.length && (
        <div className="empty">
          <p>No matching {label}.</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setQuery('')
              setSelected('')
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </>
  )
}
