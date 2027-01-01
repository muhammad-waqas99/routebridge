'use client'

import { Search, X } from 'lucide-react'
import { useRef } from 'react'

type SearchFieldProps = {
  id?: string
  label: string
  placeholder?: string
  value: string
  onChange: (query: string) => void
}

export function SearchField({ id, label, placeholder, value, onChange }: SearchFieldProps) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="search-field">
      <Search size={18} aria-hidden="true" />
      <input
        ref={input}
        id={id}
        type="search"
        aria-label={label}
        placeholder={placeholder ?? label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value && (
        <button
          type="button"
          aria-label={'Clear ' + label.toLowerCase()}
          onClick={() => {
            onChange('')
            input.current?.focus()
          }}
        >
          <X size={16} />
        </button>
      )}
    </div>
  )
}
