'use client'

import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'

export function CopyValue({ label, value }: { label: string; value: string }) {
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 3000)
    return () => clearTimeout(timer)
  }, [message])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setMessage('Copied')
    } catch {
      setMessage('Select the text to copy it manually.')
    }
  }

  return (
    <span className="profile-copy">
      <button type="button" aria-label={`Copy ${label}`} title={`Copy ${label}`} onClick={copy}>
        {message === 'Copied' ? <Check size={17} /> : <Copy size={17} />}
      </button>
      <span role="status">{message}</span>
    </span>
  )
}
