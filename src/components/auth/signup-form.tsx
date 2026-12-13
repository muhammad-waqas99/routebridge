'use client'

import Link from 'next/link'
import { useActionState } from 'react'

import { signup, type SignupState } from '@/app/actions/auth'
import { CustomSelect } from '@/components/ui/custom-select'

type CollegeOption = {
  id: string
  name: string
  code: string
}

const initialState: SignupState | undefined = undefined

export function SignupForm({ colleges }: { colleges: CollegeOption[] }) {
  const [state, formAction, pending] = useActionState(signup, initialState)

  return (
    <form action={formAction} className="auth-form">
      <div className="field">
        <label htmlFor="fullName">
          Full name
        </label>
        <input
          autoComplete="name"
          className="input"
          id="fullName"
          name="fullName"
          placeholder="Aarav Khan"
          required
          type="text"
        />
        {state?.fieldErrors?.fullName ? (
          <p className="notice warning">{state.fieldErrors.fullName}</p>
        ) : null}
      </div>

      <div className="field">
        <label htmlFor="email">
          Email
        </label>
        <input
          autoComplete="email"
          className="input"
          id="email"
          name="email"
          placeholder="student@example.com"
          required
          type="email"
        />
        {state?.fieldErrors?.email ? (
          <p className="notice warning">{state.fieldErrors.email}</p>
        ) : null}
      </div>

      <div className="field">
        <label htmlFor="password">
          Password
        </label>
        <input
          autoComplete="new-password"
          className="input"
          id="password"
          name="password"
          required
          type="password"
        />
        {state?.fieldErrors?.password ? (
          <p className="notice warning">{state.fieldErrors.password}</p>
        ) : null}
      </div>

      <div className="field">
        <label htmlFor="collegeId">
          College
        </label>
        <CustomSelect
          id="collegeId"
          name="collegeId"
          options={colleges.map((college) => ({
            value: college.id,
            label: `${college.name} (${college.code})`,
          }))}
          placeholder="Select your college"
          required
        />
        {state?.fieldErrors?.collegeId ? (
          <p className="notice warning">{state.fieldErrors.collegeId}</p>
        ) : null}
      </div>

      <div className="field">
        <label htmlFor="studentNumber">
          Student number
        </label>
        <input
          className="input"
          id="studentNumber"
          name="studentNumber"
          placeholder="NBC-2026-001"
          required
          type="text"
        />
        {state?.fieldErrors?.studentNumber ? (
          <p className="notice warning">{state.fieldErrors.studentNumber}</p>
        ) : null}
      </div>

      {state?.message ? (
        <p className="notice warning" role="alert">
          {state.message}
        </p>
      ) : null}

      <button
        className="btn btn-primary"
        disabled={pending || colleges.length === 0}
        type="submit"
      >
        {pending ? 'Creating account...' : 'Create student account'}
      </button>

      <p className="text-sm muted">
        Already have an account?{' '}
        <Link className="panel-link" href="/login">
          Sign in
        </Link>
      </p>
    </form>
  )
}
