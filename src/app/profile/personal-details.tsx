'use client'

import { Check, Mail, Pencil, Phone, UserRound } from 'lucide-react'
import { useRef, useState, useTransition } from 'react'

import { saveContact } from './actions'
import { CopyValue } from './copy-value'

interface Contact {
  fullName: string
  phone: string
  email: string | null
}

export function PersonalDetails({ fullName, phone, email }: Contact) {
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(false)
  const [issue, setIssue] = useState<Awaited<ReturnType<typeof saveContact>>>(null)
  const [pending, startTransition] = useTransition()
  const editButton = useRef<HTMLButtonElement>(null)
  const form = useRef<HTMLFormElement>(null)

  function finish(saved: boolean) {
    setEditing(false)
    setIssue(null)
    setSaved(saved)
    requestAnimationFrame(() => editButton.current?.focus({ preventScroll: true }))
  }

  function submit(data: FormData) {
    startTransition(async () => {
      const result = await saveContact(data)
      if (!result) return finish(true)
      setIssue(result)
      const field = form.current?.elements.namedItem(result.field)
      if (field instanceof HTMLInputElement) field.focus()
    })
  }

  return (
    <section className="profile-panel personal-details">
      <div className="profile-heading">
        <h2>Personal details</h2>
        {!editing && (
          <button type="button" ref={editButton} onClick={() => { setSaved(false); setEditing(true) }}>
            <Pencil size={16} /> Edit
          </button>
        )}
      </div>
      <form
        ref={form}
        onSubmit={(event) => {
          event.preventDefault()
          if (editing && !pending) submit(new FormData(event.currentTarget))
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && editing && !pending) finish(false)
        }}
        onInput={() => setIssue(null)}
      >
        <div className="profile-field">
          <UserRound size={19} />
          <div>
            {editing ? (
              <>
                <label htmlFor="fullName">Full name</label>
                <input id="fullName" name="fullName" autoComplete="name" defaultValue={fullName} autoFocus
                  required maxLength={100} readOnly={pending} aria-invalid={issue?.field === 'fullName'}
                  aria-describedby={issue?.field === 'fullName' ? 'contact-error' : undefined} />
              </>
            ) : <><span>Full name</span>{fullName}</>}
          </div>
        </div>
        <div className="profile-field">
          <Mail size={19} />
          <div><span>Login email</span>{email || 'Email unavailable'}</div>
          {email && <CopyValue label="email" value={email} />}
        </div>
        <div className="profile-field">
          <Phone size={19} />
          <div>
            {editing ? (
              <>
                <label htmlFor="phone">Phone number (optional)</label>
                <input id="phone" name="phone" type="tel" autoComplete="tel" defaultValue={phone}
                  maxLength={30} readOnly={pending} aria-invalid={issue?.field === 'phone'}
                  aria-describedby={issue?.field === 'phone' ? 'contact-error' : undefined} />
              </>
            ) : <><span>Phone number</span>{phone || 'Not added'}</>}
          </div>
        </div>
        {issue && <p id="contact-error" role="alert">{issue.error}</p>}
        {editing && (
          <div className="profile-actions">
            <button type="button" disabled={pending} onClick={() => finish(false)}>Cancel</button>
            <button type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save changes'}</button>
          </div>
        )}
      </form>
      {saved && <p role="status"><Check size={17} /> Changes saved</p>}
    </section>
  )
}
