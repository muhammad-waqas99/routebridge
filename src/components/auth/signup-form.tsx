'use client'

import Link from 'next/link'
import { useState } from 'react'

import { AppIcon } from '@/components/layout/app-icon'
import { CustomSelect } from '@/components/ui/custom-select'

export type CollegeOption = {
  id: string
  name: string
  code: string
}

export type SignupDraft = {
  fullName: string
  email: string
  collegeId: string
  studentNumber: string
  hasValidPassword: boolean
}

type SignupFieldErrors = {
  fullName?: string
  email?: string
  password?: string
  collegeId?: string
  studentNumber?: string
}

function getPasswordFeedback(password: string) {
  if (!password) return { level: 0, label: 'Minimum 8 characters required', tone: 'idle' as const }
  if (password.length < 8) {
    return {
      level: 1,
      label: `${8 - password.length} more character${8 - password.length === 1 ? '' : 's'} needed`,
      tone: 'weak' as const,
    }
  }
  const hasLettersAndNumbers = /[a-z]/i.test(password) && /\d/.test(password)
  if (password.length >= 10 && hasLettersAndNumbers) {
    return { level: 3, label: 'Strong password ready', tone: 'strong' as const }
  }
  return { level: 2, label: 'Meets 8+ character requirement', tone: 'good' as const }
}

type SignupFormProps = {
  colleges: CollegeOption[]
  onDraftChange?: (draft: SignupDraft) => void
}

export function SignupForm({ colleges, onDraftChange }: SignupFormProps) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [collegeId, setCollegeId] = useState('')
  const [studentNumber, setStudentNumber] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<SignupFieldErrors>({})

  const selectedCollege = colleges.find((college) => college.id === collegeId)
  const passwordFeedback = getPasswordFeedback(password)
  const sampleStudentId = `${selectedCollege?.code ?? 'NBC'}-2026-104`

  function emitDraft(partial: Partial<SignupDraft>) {
    onDraftChange?.({
      fullName,
      email,
      collegeId,
      studentNumber,
      hasValidPassword: password.length >= 8,
      ...partial,
    })
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const nextErrors: SignupFieldErrors = {}
    if (fullName.trim().length < 2) nextErrors.fullName = 'Enter your full name.'
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.'
    }
    if (password.length < 8) nextErrors.password = 'Password must be at least 8 characters.'
    if (!collegeId) nextErrors.collegeId = 'Select a verified college.'
    if (studentNumber.trim().length < 3) nextErrors.studentNumber = 'Enter your student number.'

    if (Object.values(nextErrors).some(Boolean)) {
      setFieldErrors(nextErrors)
      setErrorMessage(null)
      return
    }

    setPending(true)
    setErrorMessage(null)
    setSuccessMessage(null)
    setFieldErrors({})

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          collegeId,
          studentNumber: studentNumber.trim(),
        }),
      })

      const data = (await response.json().catch(() => ({}))) as {
        redirectTo?: string
        message?: string
        fieldErrors?: SignupFieldErrors
      }

      if (!response.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors)
        setErrorMessage(data.message ?? 'Could not create your account right now.')
        setPending(false)
        return
      }

      if (data.redirectTo) {
        window.location.assign(data.redirectTo)
        return
      }

      setSuccessMessage(
        data.message ?? 'Account created. Confirm your email, then sign in to continue verification.',
      )
      setPending(false)
    } catch {
      setErrorMessage('Network error while creating your account. Please try again.')
      setPending(false)
    }
  }

  return (
    <form className="auth-form" noValidate onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor="fullName">Full name</label>
        <div className="auth-input-wrap">
          <span className="auth-input-icon">
            <AppIcon name="user" size={16} />
          </span>
          <input
            aria-invalid={Boolean(fieldErrors.fullName)}
            autoComplete="name"
            className="input auth-input-has-icon"
            disabled={pending}
            id="fullName"
            name="fullName"
            onChange={(event) => {
              const value = event.target.value
              setFullName(value)
              emitDraft({ fullName: value })
              if (fieldErrors.fullName) setFieldErrors((prev) => ({ ...prev, fullName: undefined }))
            }}
            placeholder="Aarav Khan"
            required
            type="text"
            value={fullName}
          />
        </div>
        {fieldErrors.fullName ? (
          <p className="notice warning">{fieldErrors.fullName}</p>
        ) : null}
      </div>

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
              const value = event.target.value
              setEmail(value)
              emitDraft({ email: value })
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }))
            }}
            placeholder="student@college.edu"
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
            autoComplete="new-password"
            className="input auth-input-has-icon auth-input-has-toggle"
            disabled={pending}
            id="password"
            name="password"
            onChange={(event) => {
              const value = event.target.value
              setPassword(value)
              emitDraft({ hasValidPassword: value.length >= 8 })
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }))
            }}
            placeholder="At least 8 characters"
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
        <div className="password-meter" aria-live="polite">
          <div className="password-meter-track">
            <span
              className={`password-meter-fill tone-${passwordFeedback.tone}`}
              style={{ transform: `scaleX(${passwordFeedback.level / 3})` }}
            />
          </div>
          <span className="field-hint">{passwordFeedback.label}</span>
        </div>
        {fieldErrors.password ? (
          <p className="notice warning">{fieldErrors.password}</p>
        ) : null}
      </div>

      <div className="field">
        <label htmlFor="collegeId">College</label>
        <CustomSelect
          disabled={pending}
          id="collegeId"
          name="collegeId"
          onValueChange={(nextValue) => {
            setCollegeId(nextValue)
            emitDraft({ collegeId: nextValue })
            if (fieldErrors.collegeId) setFieldErrors((prev) => ({ ...prev, collegeId: undefined }))
          }}
          options={colleges.map((college) => ({
            value: college.id,
            label: `${college.name} (${college.code})`,
          }))}
          placeholder="Select your college"
          required
          value={collegeId}
        />
        {fieldErrors.collegeId ? (
          <p className="notice warning">{fieldErrors.collegeId}</p>
        ) : null}
      </div>

      <div className="field">
        <div className="field-label-row">
          <label htmlFor="studentNumber">Student number</label>
          <button
            className="field-helper-btn"
            disabled={pending}
            onClick={() => {
              const targetCollegeId = collegeId || colleges[0]?.id || ''
              const targetCode =
                colleges.find((item) => item.id === targetCollegeId)?.code ?? 'NBC'
              const generated = `${targetCode}-2026-104`
              if (!collegeId && targetCollegeId) {
                setCollegeId(targetCollegeId)
              }
              setStudentNumber(generated)
              setFieldErrors((prev) => ({ ...prev, collegeId: undefined, studentNumber: undefined }))
              emitDraft({ collegeId: targetCollegeId, studentNumber: generated })
            }}
            type="button"
          >
            Use sample ID ({sampleStudentId})
          </button>
        </div>
        <div className="auth-input-wrap">
          <span className="auth-input-icon">
            <AppIcon name="shield" size={16} />
          </span>
          <input
            aria-invalid={Boolean(fieldErrors.studentNumber)}
            className="input auth-input-has-icon"
            disabled={pending}
            id="studentNumber"
            name="studentNumber"
            onChange={(event) => {
              const value = event.target.value
              setStudentNumber(value)
              emitDraft({ studentNumber: value })
              if (fieldErrors.studentNumber) {
                setFieldErrors((prev) => ({ ...prev, studentNumber: undefined }))
              }
            }}
            placeholder={sampleStudentId}
            required
            type="text"
            value={studentNumber}
          />
        </div>
        <span className="field-hint">
          {selectedCollege
            ? `${selectedCollege.name} admin verifies this ID before route access opens.`
            : 'Match the enrollment ID issued by your college.'}
        </span>
        {fieldErrors.studentNumber ? (
          <p className="notice warning">{fieldErrors.studentNumber}</p>
        ) : null}
      </div>

      {errorMessage ? (
        <p className="notice warning" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {successMessage ? (
        <p className="notice success" role="status">
          {successMessage}
        </p>
      ) : null}

      <button
        className="btn btn-primary auth-submit-btn"
        disabled={pending || colleges.length === 0}
        type="submit"
      >
        <span>{pending ? 'Creating account...' : 'Create student account'}</span>
        <AppIcon name="arrowRight" size={16} />
      </button>

      <p className="auth-card-footer muted">
        Already have an account?{' '}
        <Link className="panel-link" href="/login">
          Sign in
        </Link>
      </p>
    </form>
  )
}
