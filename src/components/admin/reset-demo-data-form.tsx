'use client'

import { resetDemoDataAction } from '@/app/actions/operations'

export function ResetDemoDataForm() {
  return (
    <form
      action={resetDemoDataAction}
      onSubmit={(event) => {
        if (!window.confirm('Reset bookings, requests, approvals, notifications and incidents?')) event.preventDefault()
      }}
    >
      <button className="btn btn-danger" type="submit">Reset local demo data</button>
    </form>
  )
}
