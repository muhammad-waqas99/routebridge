'use client'

import { useActionState } from 'react'

import { login, type LoginState } from '@/app/actions/auth'

const initialState: LoginState | undefined = undefined

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState)

  return (
    <form action={formAction} className="auth-form">
      <div className="field">
        <label htmlFor="email">
          Email
        </label>
        <input
          autoComplete="email"
          className="input"
          id="email"
          name="email"
          placeholder="student.one@routebridge.demo"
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
          autoComplete="current-password"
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

      {state?.message ? (
        <p className="notice warning" role="alert">
          {state.message}
        </p>
      ) : null}

      <button
        className="btn btn-primary"
        disabled={pending}
        type="submit"
      >
        {pending ? 'Signing in...' : 'Sign in'}
      </button>
    </form>
  )
}
