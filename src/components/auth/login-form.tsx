'use client'

import { useState } from 'react'

import { AppIcon } from '@/components/layout/app-icon'

import type { DemoAccount } from './demo-accounts'

type LoginFieldErrors = {
  email?: string
  password?: string
}

type LoginFormProps = {
  accounts: DemoAccount[]
  demoPassword?: string
  email?: string
  password?: string
  activeAccountId?: string
  clearNonce?: number
  onEmailChange?: (value: string) => void
  onPasswordChange?: (value: string) => void
  onActiveAccountChange?: (id: string) => void
  onSelectRole?: (account: DemoAccount) => void
}

export function LoginForm({
  accounts,
  demoPassword = '',
  email: controlledEmail,
  password: controlledPassword,
  activeAccountId: controlledActiveId,
  clearNonce = 0,
  onEmailChange,
  onPasswordChange,
  onActiveAccountChange,
  onSelectRole,
}: LoginFormProps) {
  const [internalEmail, setInternalEmail] = useState('')
  const [internalPassword, setInternalPassword] = useState('')
  const [internalActiveId, setInternalActiveId] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [errorState, setErrorState] = useState<{
    nonce: number
    message: string | null
    fields: LoginFieldErrors
  }>({ nonce: 0, message: null, fields: {} })

  const email = controlledEmail !== undefined ? controlledEmail : internalEmail
  const password = controlledPassword !== undefined ? controlledPassword : internalPassword
  const currentAccountId = controlledActiveId !== undefined ? controlledActiveId : internalActiveId

  const fieldErrors = errorState.nonce === clearNonce ? errorState.fields : {}
  const errorMessage = errorState.nonce === clearNonce ? errorState.message : null

  function updateEmail(value: string) {
    if (onEmailChange) onEmailChange(value)
    else setInternalEmail(value)
  }

  function updatePassword(value: string) {
    if (onPasswordChange) onPasswordChange(value)
    else setInternalPassword(value)
  }

  function updateActiveAccountId(id: string) {
    if (onActiveAccountChange) onActiveAccountChange(id)
    else setInternalActiveId(id)
  }

  function setErrors(message: string | null, fields: LoginFieldErrors) {
    setErrorState({ nonce: clearNonce, message, fields })
  }

  async function submitCredentials(nextEmail: string, nextPassword: string) {
    if (pending) return
    const trimmedEmail = nextEmail.trim()
    const nextErrors: LoginFieldErrors = {}

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.'
    }
    if (!nextPassword) {
      nextErrors.password = 'Enter your password.'
    }

    if (nextErrors.email || nextErrors.password) {
      setErrors(null, nextErrors)
      document.getElementById(nextErrors.email ? 'email' : 'password')?.focus()
      return
    }

    setPending(true)
    setErrors(null, {})

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, password: nextPassword }),
      })

      const data = (await response.json().catch(() => ({}))) as {
        redirectTo?: string
        message?: string
        fieldErrors?: LoginFieldErrors
      }

      if (!response.ok || !data.redirectTo) {
        setErrors(data.message ?? 'Could not sign in right now. Please try again.', data.fieldErrors ?? {})
        setPending(false)
        return
      }

      window.location.assign(data.redirectTo)
    } catch {
      setErrors('Network error while signing in. Please try again.', {})
      setPending(false)
    }
  }

  function handleDemoSelect(account: DemoAccount, immediate = false) {
    updateActiveAccountId(account.id)
    updateEmail(account.email)
    updatePassword(demoPassword)
    setErrors(null, {})
    onSelectRole?.(account)

    if (immediate) {
      void submitCredentials(account.email, demoPassword)
    }
  }

  const [demoOpen, setDemoOpen] = useState(true)
  const activeDemo = accounts.find((account) => account.id === currentAccountId)

  return (
    <div className="auth-form-stack">
      <form
        className="auth-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void submitCredentials(email, password)
        }}
      >
        <div className="field">
          <label htmlFor="email">Email</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon">
              <AppIcon name="mail" size={16} />
            </span>
            <input
              aria-invalid={Boolean(fieldErrors.email)}
              autoComplete="email"
              className="input auth-input-has-icon"
              disabled={pending}
              id="email"
              name="email"
              onChange={(event) => {
                updateEmail(event.target.value)
                updateActiveAccountId('')
                if (fieldErrors.email) setErrors(errorMessage, { ...fieldErrors, email: undefined })
              }}
              placeholder="student@college.edu"
              required
              type="email"
              value={email}
            />
          </div>
          {fieldErrors.email ? <p className="notice warning">{fieldErrors.email}</p> : null}
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon">
              <AppIcon name="lock" size={16} />
            </span>
            <input
              aria-invalid={Boolean(fieldErrors.password)}
              autoComplete="current-password"
              className="input auth-input-has-icon auth-input-has-toggle"
              disabled={pending}
              id="password"
              name="password"
              onChange={(event) => {
                updatePassword(event.target.value)
                updateActiveAccountId('')
                if (fieldErrors.password) setErrors(errorMessage, { ...fieldErrors, password: undefined })
              }}
              placeholder="Enter your password"
              required
              type={showPassword ? 'text' : 'password'}
              value={password}
            />
            <button
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="password-toggle"
              onClick={() => setShowPassword((current) => !current)}
              type="button"
            >
              <AppIcon name={showPassword ? 'eyeOff' : 'eye'} size={16} />
            </button>
          </div>
          {fieldErrors.password ? <p className="notice warning">{fieldErrors.password}</p> : null}
        </div>

        {errorMessage ? (
          <p className="notice warning" role="alert">
            {errorMessage}
          </p>
        ) : null}

        <button className="btn btn-primary auth-submit-btn" disabled={pending} type="submit">
          <span>{pending ? 'Signing in...' : 'Sign in'}</span>
          <AppIcon name="arrowRight" size={16} />
        </button>
      </form>
      {demoPassword ? (
        <div className="demo-picker" aria-label="Demo accounts">
          <button
            type="button"
            className="demo-expand"
            aria-controls="demo-choices"
            aria-expanded={demoOpen}
            onClick={() => setDemoOpen(!demoOpen)}
          >
            <strong>Demo accounts</strong>
            <span>{demoOpen ? 'Hide roles −' : 'Show roles +'}</span>
          </button>
          <div id="demo-choices" hidden={!demoOpen}>
            <div className="demo-role-grid">
              {accounts.map((account) => {
                const selected = currentAccountId === account.id
                return (
                  <button
                    aria-pressed={selected}
                    className={`demo-role-btn ${selected ? 'is-selected' : ''}`}
                    disabled={pending}
                    key={account.id}
                    onClick={() => handleDemoSelect(account, false)}
                    onDoubleClick={() => handleDemoSelect(account, true)}
                    type="button"
                  >
                    <strong>{account.roleLabel}</strong>
                    <span>{account.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
          {activeDemo ? (
            <div className="demo-selected-bar">
              <div>
                <strong>{activeDemo.name}</strong>
                <span>{activeDemo.email}</span>
              </div>
              <button
                className="btn btn-secondary btn-small"
                disabled={pending}
                onClick={() => handleDemoSelect(activeDemo, true)}
                type="button"
              >
                {pending ? 'Signing in...' : 'Instant sign in'}
                <AppIcon name="arrowRight" size={14} />
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
