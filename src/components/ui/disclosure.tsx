'use client'

import { ChevronDown } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'

type DisclosureProps = {
  label: ReactNode
  expandedLabel?: string
  className: string
  children: ReactNode
}

export function Disclosure({ label, expandedLabel, className, children }: DisclosureProps) {
  const [open, setOpen] = useState(false)
  const panelId = useId()

  return (
    <div className={`disclosure ${className}`} data-open={open}>
      <button
        type="button"
        className="disclosure-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        {open && expandedLabel ? expandedLabel : label}
        <ChevronDown size={17} aria-hidden="true" />
      </button>
      <div className="disclosure-panel" id={panelId} inert={!open}>
        <div className="disclosure-inner">{children}</div>
      </div>
    </div>
  )
}
