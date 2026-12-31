'use client'

import Link from 'next/link'
import { useState } from 'react'

import { AppIcon } from '@/components/layout/app-icon'
import { Brand } from '@/components/layout/brand'
import { ThemeControl } from '@/components/layout/theme-control'

import type { DemoAccount } from './demo-accounts'
import { LoginForm } from './login-form'

export function LoginWorkspace({ accounts, demoPassword = '' }: { accounts: DemoAccount[]; demoPassword?: string }) {
  const showcaseRoles = accounts.slice(0, 4)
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

  return (
    <main className="auth-wrap">
      <section className="auth-aside auth-login-aside">
        <div className="auth-aside-scrim" aria-hidden="true" />
        <div className="auth-aside-content">
          <div className="auth-aside-top">
            <Brand />
            <Link className="auth-back-link" href="/">
              <AppIcon name="arrowLeft" size={14} />
              <span>Overview</span>
            </Link>
          </div>

          <div className="auth-showcase-body">
            <div className="eyebrow auth-eyebrow-light">VERIFIED TRANSPORT FALLBACK</div>
            <h1>Keep moving when your usual route changes.</h1>
            <p>
              Sign in to view approved routes, request a fallback seat after missing a shuttle, and track every approval and boarding update.
            </p>

            <div className="auth-role-tabs" role="tablist" aria-label="Role preview">
              {showcaseRoles.map((account) => {
                const active = previewRole.id === account.id
                return (
                  <button
                    aria-selected={active}
                    className={`auth-role-tab ${active ? 'is-active' : ''}`}
                    key={account.id}
                    onClick={() => setPreviewRole(account)}
                    role="tab"
                    type="button"
                  >
                    {account.roleLabel}
                  </button>
                )
              })}
            </div>

            <div className="auth-3d-stage">
              <article className="auth-preview-card" key={previewRole.id}>
                <div className="auth-preview-head">
                  <div>
                    <span className="auth-preview-kicker">{previewRole.roleLabel} workspace</span>
                    <strong>{previewRole.name}</strong>
                  </div>
                  <span className="auth-preview-path">{previewRole.workspacePath}</span>
                </div>
                <p className="auth-preview-summary">{previewRole.summary}</p>
                <ul className="auth-preview-list">
                  {previewRole.highlights.map((item) => (
                    <li key={item}>
                      <AppIcon name="checkCircle" size={14} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                {demoPassword ? (
                  <div className="auth-preview-actions">
                    <button
                      className="auth-preview-fill"
                      onClick={() => handleFillFromPreview(previewRole)}
                      type="button"
                    >
                      <span>Use {previewRole.roleLabel.toLowerCase()} demo</span>
                      <AppIcon name="arrowRight" size={14} />
                    </button>
                  </div>
                ) : null}
              </article>
            </div>
          </div>

          <p className="auth-aside-foot">Approval-based · Role controlled · No live GPS</p>
        </div>
      </section>

      <section className="auth-content">
        <div className="auth-top-bar">
          <Link className="btn btn-quiet btn-small auth-mobile-home" href="/">
            <AppIcon name="arrowLeft" size={14} />
            <span>Home</span>
          </Link>
          <div className="auth-top-right">
            <Link className="btn btn-secondary btn-small" href="/signup">
              Student signup
            </Link>
            <ThemeControl />
          </div>
        </div>

        <div className="auth-card auth-card-elevated">
          <div className="auth-card-head">
            <div className="eyebrow">ROUTEBRIDGE ACCESS</div>
            <h2>Sign in to continue</h2>
            <p>
              {demoPassword
                ? 'Choose a demo role below or sign in with any RouteBridge account.'
                : 'Use your verified RouteBridge credentials to open your workspace.'}
            </p>
          </div>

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

          <p className="auth-card-footer muted">
            New student?{' '}
            <Link className="panel-link" href="/signup">
              Create a student account
            </Link>
          </p>
        </div>
      </section>
    </main>
  )
}
