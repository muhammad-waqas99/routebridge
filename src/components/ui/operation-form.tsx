'use client'

import { startTransition, useActionState, useRef, type ReactNode, type SubmitEvent } from 'react'

type OperationFormProps = {
  action: (data: FormData) => Promise<string | undefined>
  children: ReactNode
  className?: string
}

export function OperationForm({ action, children, className }: OperationFormProps) {
  const form = useRef<HTMLFormElement>(null)
  const [error, submit, pending] = useActionState(async (_previous: string | undefined, data: FormData) => {
    const message = await action(data)
    if (!message) form.current?.reset()
    return message
  }, undefined)

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const data = new FormData(event.currentTarget, event.nativeEvent.submitter)
    startTransition(() => submit(data))
  }

  return (
    <form ref={form} action={submit} onSubmit={handleSubmit} className={className} aria-busy={pending}>
      {children}
      {pending && <span role="status">Saving…</span>}
      {!pending && error && <p className="notice warning" role="alert">{error}</p>}
    </form>
  )
}
