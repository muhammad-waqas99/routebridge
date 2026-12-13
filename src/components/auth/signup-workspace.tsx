'use client'

import Link from 'next/link'
import { useState } from 'react'

import { AppIcon } from '@/components/layout/app-icon'
import { Brand } from '@/components/layout/brand'
import { ThemeControl } from '@/components/layout/theme-control'

import { LoginRouteScene } from './login-route-scene'
import { SignupForm, type CollegeOption, type SignupDraft } from './signup-form'

export function SignupWorkspace({ colleges }: { colleges: CollegeOption[] }) {
  const [draft, setDraft] = useState<SignupDraft>({
    fullName: '',
    email: '',
    collegeId: '',
    studentNumber: '',
    hasValidPassword: false,
  })

  const selectedCollege = colleges.find((college) => college.id === draft.collegeId)
  const accountReady =
    draft.fullName.trim().length >= 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim()) &&
    draft.hasValidPassword
  const enrollmentReady = Boolean(selectedCollege && draft.studentNumber.trim().length >= 3)

  return (
    <main className="auth-wrap">
      <section className="auth-aside auth-login-aside">
        <div className="auth-route-art">
          <LoginRouteScene doorOpen={accountReady && enrollmentReady} introProgress={0} parked />
        </div>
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
            <div className="eyebrow auth-eyebrow-light">STUDENT VERIFICATION PASS</div>
            <h1>Verify once. Travel with clarity.</h1>
            <p>
              Create your student account and your college admin will confirm enrollment before fallback routes unlock.
            </p>

            <div className="auth-3d-stage">
              <article className="auth-preview-card signup-pass-card">
                <div className="auth-preview-head">
                  <div>
                    <span className="auth-preview-kicker">Enrollment pass preview</span>
                    <strong>{draft.fullName.trim() || 'Student full name'}</strong>
                  </div>
                  <span className="auth-preview-path">
                    {selectedCollege ? selectedCollege.code : 'COLLEGE'}
                  </span>
                </div>
                <div className="signup-pass-meta">
                  <div>
                    <small>College</small>
                    <span>{selectedCollege ? selectedCollege.name : 'Select verified college'}</span>
                  </div>
                  <div>
                    <small>Student number</small>
                    <span>{draft.studentNumber.trim() || 'Waiting for ID'}</span>
                  </div>
                </div>
                <div className="signup-stepper" aria-label="Signup verification progress">
                  <div className={`signup-step ${accountReady ? 'is-done' : 'is-current'}`}>
                    <span>1</span>
                    <small>Account details</small>
                  </div>
                  <div
                    className={`signup-step ${
                      enrollmentReady ? 'is-done' : accountReady ? 'is-current' : ''
                    }`}
                  >
                    <span>2</span>
                    <small>College ID</small>
                  </div>
                  <div className={`signup-step ${accountReady && enrollmentReady ? 'is-current' : ''}`}>
                    <span>3</span>
                    <small>Admin approval</small>
                  </div>
                </div>
              </article>
            </div>
          </div>

          <p className="auth-aside-foot">Verified colleges only · Student eligibility enforced</p>
        </div>
      </section>

      <section className="auth-content">
        <div className="auth-top-bar">
          <Link className="btn btn-quiet btn-small auth-mobile-home" href="/">
            <AppIcon name="arrowLeft" size={14} />
            <span>Home</span>
          </Link>
          <div className="auth-top-right">
            <Link className="btn btn-secondary btn-small" href="/login">
              Sign in
            </Link>
            <ThemeControl />
          </div>
        </div>

        <div className="auth-card auth-card-elevated">
          <div className="auth-card-head">
            <div className="eyebrow">NEW STUDENT REGISTRATION</div>
            <h2>Create a student account</h2>
            <p>Your college reviews enrollment details before shuttle fallback access is enabled.</p>
          </div>

          {colleges.length ? (
            <SignupForm colleges={colleges} onDraftChange={setDraft} />
          ) : (
            <p className="notice warning">
              No verified colleges are available for signup yet.
            </p>
          )}
        </div>
      </section>
    </main>
  )
}
