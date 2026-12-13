'use client'

import { useActionState, useState } from 'react'

import { resetDemoDataAction, type DemoResetState } from '@/app/actions/operations'

const initialState: DemoResetState = { success: false, message: '' }

export function ResetDemoDataForm() {
  const [confirming, setConfirming] = useState(false)
  const [state, formAction, pending] = useActionState(resetDemoDataAction, initialState)

  return (
    <div className="actions">
      {!confirming || state.success ? (
        <button className="btn btn-danger" onClick={() => setConfirming(true)} type="button">
          Reset local demo data
        </button>
      ) : (
        <form action={formAction} className="actions">
          <button className="btn btn-danger btn-small" disabled={pending} type="submit">
            {pending ? 'Resetting...' : 'Confirm reset'}
          </button>
          <button className="btn btn-secondary btn-small" disabled={pending} onClick={() => setConfirming(false)} type="button">
            Cancel
          </button>
        </form>
      )}
      {state.message && !state.success ? (
        <p className={`notice ${state.success ? 'success' : 'warning'}`} role="status">
          {state.message}
        </p>
      ) : null}
    </div>
  )
}
