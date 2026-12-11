'use client'

import { useActionState } from 'react'

import { login, type LoginState } from '@/app/actions/auth'

const initialState: LoginState | undefined = undefined

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState)

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="email">
          Email
        </label>
        <input
          autoComplete="email"
          className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-slate-500"
          id="email"
          name="email"
          placeholder="student.one@routebridge.demo"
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
          autoComplete="current-password"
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

      {state?.message ? (
        <p className="border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {state.message}
        </p>
      ) : null}

      <button
        className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-400"
        disabled={pending}
        type="submit"
      >
        {pending ? 'Signing in...' : 'Sign in'}
      </button>
    </form>
  )
}
