'use client'

import Link from 'next/link'
import { useActionState } from 'react'

import { signup, type SignupState } from '@/app/actions/auth'

type CollegeOption = {
  id: string
  name: string
  code: string
}

const initialState: SignupState | undefined = undefined

export function SignupForm({ colleges }: { colleges: CollegeOption[] }) {
  const [state, formAction, pending] = useActionState(signup, initialState)

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="fullName">
          Full name
        </label>
        <input
          autoComplete="name"
          className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-slate-500"
          id="fullName"
          name="fullName"
          placeholder="Aarav Khan"
          required
          type="text"
        />
        {state?.fieldErrors?.fullName ? (
          <p className="mt-1 text-sm text-red-700">{state.fieldErrors.fullName}</p>
        ) : null}
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="email">
          Email
        </label>
        <input
          autoComplete="email"
          className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-slate-500"
          id="email"
          name="email"
          placeholder="student@example.com"
          required
          type="email"
        />
        {state?.fieldErrors?.email ? (
          <p className="mt-1 text-sm text-red-700">{state.fieldErrors.email}</p>
        ) : null}
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="password">
          Password
        </label>
        <input
          autoComplete="new-password"
          className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-slate-500"
          id="password"
          name="password"
          required
          type="password"
        />
        {state?.fieldErrors?.password ? (
          <p className="mt-1 text-sm text-red-700">{state.fieldErrors.password}</p>
        ) : null}
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="collegeId">
          College
        </label>
        <select
          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-slate-500"
          defaultValue=""
          id="collegeId"
          name="collegeId"
          required
        >
          <option disabled value="">
            Select your college
          </option>
          {colleges.map((college) => (
            <option key={college.id} value={college.id}>
              {college.name} ({college.code})
            </option>
          ))}
        </select>
        {state?.fieldErrors?.collegeId ? (
          <p className="mt-1 text-sm text-red-700">{state.fieldErrors.collegeId}</p>
        ) : null}
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="studentNumber">
          Student number
        </label>
        <input
          className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-slate-500"
          id="studentNumber"
          name="studentNumber"
          placeholder="NBC-2026-001"
          required
          type="text"
        />
        {state?.fieldErrors?.studentNumber ? (
          <p className="mt-1 text-sm text-red-700">{state.fieldErrors.studentNumber}</p>
        ) : null}
      </div>

      {state?.message ? (
        <p className="border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {state.message}
        </p>
      ) : null}

      <button
        className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-400"
        disabled={pending || colleges.length === 0}
        type="submit"
      >
        {pending ? 'Creating account...' : 'Create student account'}
      </button>

      <p className="text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link className="font-medium text-slate-900 underline" href="/login">
          Sign in
        </Link>
      </p>
    </form>
  )
}
