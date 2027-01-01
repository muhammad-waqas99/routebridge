'use client'

import Link from 'next/link'
import { useState } from 'react'

import { ArrowRight, BusFront, Check, ChevronLeft, ChevronRight, Route } from 'lucide-react'
import { AccessLayout } from './access-layout'
import type { DemoAccount } from './demo-accounts'
import { LoginForm } from './login-form'

export function LoginWorkspace({
  accounts,
  demoPassword = '',
}: {
  accounts: DemoAccount[]
  demoPassword?: string
}) {
  const [previewRole, setPreviewRole] = useState<DemoAccount>(accounts[0])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [activeAccountId, setActiveAccountId] = useState('')
  const [clearNonce, setClearNonce] = useState(0)

  function handleFillFromPreview(account: DemoAccount) {
    setPreviewRole(account)
    setActiveAccountId(account.id)
    setEmail(account.email)
    setPassword(demoPassword)
    setClearNonce((previous) => previous + 1)
  }

  const currentIndex = accounts.findIndex((account) => account.id === previewRole.id)

  function changePreview(direction: number) {
    const index = (currentIndex + direction + accounts.length) % accounts.length
    setPreviewRole(accounts[index])
  }

  return (
    <AccessLayout
      mode="login"
      preview={
        <>
          <div className="preview-heading">
            <span>
              <Route size={19} /> Campus transport
            </span>
            <h2>Explore the roles</h2>
          </div>
          <article className="pass-visual role-pass" aria-live="polite" aria-atomic="true">
            <div className="pass-title">
              <BusFront size={22} /> RouteBridge <span>Preview</span>
            </div>
            <h3>{previewRole.roleLabel}</h3>
            <p>{previewRole.summary}</p>
            <ul>
              {previewRole.highlights.map((highlight) => (
                <li key={highlight}>
                  <Check size={16} />
                  {highlight}
                </li>
              ))}
            </ul>
          </article>
          <div className="role-navigation">
            <button
              type="button"
              className="pass-toggle"
              aria-label="Previous role"
              onClick={() => changePreview(-1)}
            >
              <ChevronLeft size={18} />
            </button>
            <span>
              {currentIndex + 1} of {accounts.length}
            </span>
            <button
              type="button"
              className="pass-toggle"
              aria-label="Next role"
              onClick={() => changePreview(1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          {demoPassword ? (
            <button
              type="button"
              className="pass-toggle role-fill"
              onClick={() => {
                handleFillFromPreview(previewRole)
                document.getElementById('email')?.focus()
              }}
            >
              Use {previewRole.roleLabel.toLowerCase()} demo <ArrowRight size={16} />
            </button>
          ) : null}
        </>
      }
    >
      <h1 id="access-heading">Welcome back</h1>
      <p className="enroll-sub">Sign in to your RouteBridge workspace.</p>
      <LoginForm
        activeAccountId={activeAccountId}
        clearNonce={clearNonce}
        email={email}
        onActiveAccountChange={setActiveAccountId}
        onEmailChange={setEmail}
        onPasswordChange={setPassword}
        onSelectRole={(account) => setPreviewRole(account)}
        password={password}
        accounts={accounts}
        demoPassword={demoPassword}
      />

      <p className="login-signup">
        New student?{' '}
        <Link className="panel-link" href="/signup">
          Create an account
        </Link>
      </p>
    </AccessLayout>
  )
}
