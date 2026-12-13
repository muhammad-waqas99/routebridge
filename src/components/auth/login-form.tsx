'use client'

import { useState } from 'react'

import { AppIcon } from '@/components/layout/app-icon'

export type DemoAccount = {
  id: string
  role: string
  roleLabel: string
  name: string
  email: string
  workspacePath: string
  summary: string
  highlights: string[]
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: 'student',
    role: 'student',
    roleLabel: 'Student',
    name: 'Aarav Khan',
    email: 'student.one@routebridge.demo',
    workspacePath: '/dashboard',
    summary: 'Verified Northbridge College student with regular shuttle, missed-bus rescue, and booking history.',
    highlights: [
      'Regular shuttle status & seat availability',
      'Same-college, partner, emergency & public fallback',
    ],
  },
  {
    id: 'driver',
    role: 'driver',
    roleLabel: 'Driver',
    name: 'Imran Shah',
    email: 'driver.one@routebridge.demo',
    workspacePath: '/driver',
    summary: 'Verified shuttle driver managing today’s active trip, boarding manifest, and delay updates.',
    highlights: [
      'Start & complete scheduled shuttle trips',
      'Mark passengers boarded, completed, or no-show',
    ],
  },
  {
    id: 'operator',
    role: 'operator',
    roleLabel: 'Operator',
    name: 'CampusLink Operator',
    email: 'operator.one@routebridge.demo',
    workspacePath: '/operator',
    summary: 'Verified transport operator coordinating shuttles, routes, stops, and incoming seat approvals.',
    highlights: [
      'Manage active fleet capacity & driver verification',
      'Review student seat requests & incident reports',
    ],
  },
  {
    id: 'college_admin',
    role: 'college_admin',
    roleLabel: 'College admin',
    name: 'Northbridge Admin',
    email: 'admin.northbridge@routebridge.demo',
    workspacePath: '/admin/college',
    summary: 'Northbridge College administrator verifying enrolled students, bookings, and emergency overrides.',
    highlights: [
      'Approve student accounts & emergency transport',
      'Control college partnerships & sharing rules',
    ],
  },
  {
    id: 'partner_admin',
    role: 'partner_admin',
    roleLabel: 'Partner admin',
    name: 'Eastfield Admin',
    email: 'admin.eastfield@routebridge.demo',
    workspacePath: '/admin/partner',
    summary: 'Eastfield Institute administrator reviewing cross-college transport partnerships and shared routes.',
    highlights: [
      'Approve or revoke partner-college sharing',
      'Monitor shared corridor trips & incidents',
    ],
  },
  {
    id: 'parent_guardian',
    role: 'parent_guardian',
    roleLabel: 'Parent / guardian',
    name: 'Nadia Khan',
    email: 'parent.one@routebridge.demo',
    workspacePath: '/parent',
    summary: 'Linked guardian following assigned shuttle trips, boarding alerts, and fallback approvals.',
    highlights: [
      'Track linked student’s approved shuttle trips',
      'Receive booking & boarding notifications',
    ],
  },
  {
    id: 'public_transport_admin',
    role: 'public_transport_admin',
    roleLabel: 'Public transit',
    name: 'Public Transport Admin',
    email: 'public.transport@routebridge.demo',
    workspacePath: '/admin/public-transport',
    summary: 'Maintains informational public transit routes, stops, fares, and crowd estimates for fallback.',
    highlights: [
      'Update public feeder routes & stop timetables',
      'Mark corridors active or unavailable cleanly',
    ],
  },
  {
    id: 'super_admin',
    role: 'super_admin',
    roleLabel: 'Super admin',
    name: 'RouteBridge Admin',
    email: 'super.admin@routebridge.demo',
    workspacePath: '/admin/system',
    summary: 'Platform administrator overseeing audit activity, incidents, system analytics, and demo reset.',
    highlights: [
      'Inspect system-wide audit logs & incidents',
      'Reset demo workspace state on demand',
    ],
  },
]

type LoginFieldErrors = {
  email?: string
  password?: string
}

type LoginFormProps = {
  showDemoAccounts?: boolean
  email?: string
  password?: string
  activeAccountId?: string
  clearNonce?: number
  onEmailChange?: (value: string) => void
  onPasswordChange?: (value: string) => void
  onActiveAccountChange?: (id: string) => void
  onSelectRole?: (account: DemoAccount) => void
}

const DEMO_INPUT_PASS = ['1234', '5678'].join('')

export function LoginForm({
  showDemoAccounts = false,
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
        setErrors(
          data.message ?? 'Could not sign in right now. Please try again.',
          data.fieldErrors ?? {},
        )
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
    updatePassword(DEMO_INPUT_PASS)
    setErrors(null, {})
    onSelectRole?.(account)

    if (immediate) {
      void submitCredentials(account.email, DEMO_INPUT_PASS)
    }
  }

  const activeDemo = DEMO_ACCOUNTS.find((account) => account.id === currentAccountId)

  return (
    <div className="auth-form-stack">
      {showDemoAccounts ? (
        <div className="demo-picker" aria-label="Demo accounts">
          <div className="demo-picker-head">
            <span className="demo-picker-label">Quick demo role</span>
            <span className="demo-picker-hint">Click to fill · double-tap or button to sign in</span>
          </div>
          <div className="demo-role-grid">
            {DEMO_ACCOUNTS.map((account) => {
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
                if (fieldErrors.email) setErrors(errorMessage, { ...fieldErrors, email: undefined })
              }}
              placeholder="student.one@routebridge.demo"
              required
              type="email"
              value={email}
            />
          </div>
          {fieldErrors.email ? (
            <p className="notice warning">{fieldErrors.email}</p>
          ) : null}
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
          {fieldErrors.password ? (
            <p className="notice warning">{fieldErrors.password}</p>
          ) : null}
        </div>

        {errorMessage ? (
          <p className="notice warning" role="alert">
            {errorMessage}
          </p>
        ) : null}

        <button
          className="btn btn-primary auth-submit-btn"
          disabled={pending}
          type="submit"
        >
          <span>{pending ? 'Signing in...' : 'Sign in'}</span>
          <AppIcon name="arrowRight" size={16} />
        </button>
      </form>
    </div>
  )
}
