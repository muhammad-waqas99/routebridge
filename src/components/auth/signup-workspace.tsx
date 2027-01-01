'use client'

import { useState } from 'react'

import { BusFront, Check, GraduationCap, RotateCw, ScanLine } from 'lucide-react'
import { AccessLayout } from './access-layout'

import { SignupForm, type CollegeOption, type SignupDraft } from './signup-form'

export function SignupWorkspace({ colleges }: { colleges: CollegeOption[] }) {
  const [draft, setDraft] = useState<SignupDraft>({
    fullName: '',
    email: '',
    collegeId: '',
    studentNumber: '',
    hasValidPassword: false,
  })

  const [showGuide, setShowGuide] = useState(false)
  const college = colleges.find((item) => item.id === draft.collegeId)
  const completed = [
    draft.fullName.trim().length >= 2,
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim()),
    draft.hasValidPassword,
    Boolean(college),
    draft.studentNumber.trim().length >= 3,
  ].filter(Boolean).length

  return (
    <AccessLayout
      mode="signup"
      preview={
        <>
          <div className="preview-heading">
            <span>
              <GraduationCap size={20} /> Campus transport
            </span>
            <h2>Your student pass</h2>
          </div>
          <div className="pass-visual" id="pass-preview" data-guide={showGuide}>
            <div className="pass-title">
              <BusFront size={22} /> RouteBridge <span>Preview</span>
            </div>
            {showGuide ? (
              <div className="pass-guide">
                <h3>How approval works</h3>
                <ol>
                  <li>Register with your college ID.</li>
                  <li>Your college checks your enrollment.</li>
                  <li>Once approved, you can request a seat.</li>
                </ol>
              </div>
            ) : (
              <>
                <svg viewBox="0 0 400 74" className="pass-track" aria-hidden="true">
                  <path
                    d="M-6 52H102Q117 52 128 41L144 25Q155 14 170 14H245Q260 14 271 25L287 41Q298 52 313 52H410"
                    stroke="currentColor"
                    fill="none"
                    strokeWidth="4"
                  />
                  {[54, 196, 342].map((cx, index) => (
                    <circle
                      key={cx}
                      cx={cx}
                      cy={index === 1 ? 14 : 52}
                      r="8"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill={index === 2 ? 'currentColor' : '#fff'}
                    />
                  ))}
                </svg>
                <h3>{draft.fullName.trim() || 'Your name'}</h3>
                <p>{college?.name ?? 'College name'}</p>
                <div className="pass-number">
                  <span>{draft.studentNumber.trim() || 'Student number'}</span>
                  <ScanLine size={23} />
                </div>
              </>
            )}
          </div>
          <button
            className="pass-toggle"
            type="button"
            aria-controls="pass-preview"
            aria-pressed={showGuide}
            onClick={() => setShowGuide(!showGuide)}
          >
            <RotateCw size={16} /> {showGuide ? 'Show my pass' : 'How approval works'}
          </button>
          <div className="pass-progress">
            <span>
              {completed === 5 ? (
                <>
                  <Check size={17} /> Details filled in
                </>
              ) : (
                'Registration progress'
              )}
            </span>
            <span>{completed} of 5</span>
            <progress value={completed} max={5} aria-label="Registration progress" />
          </div>
        </>
      }
    >
      <h1 id="access-heading">Create your account</h1>
      <p className="enroll-sub">Your college checks your student ID before you can book a ride.</p>
      {colleges.length ? (
        <SignupForm colleges={colleges} onDraftChange={setDraft} />
      ) : (
        <p className="notice warning">No verified colleges are available for signup yet.</p>
      )}
    </AccessLayout>
  )
}
