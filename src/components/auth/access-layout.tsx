import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

import { Brand } from '@/components/layout/brand'
import { ThemeControl } from '@/components/layout/theme-control'

type AccessLayoutProps = {
  mode: 'login' | 'signup'
  preview: ReactNode
  children: ReactNode
}

export function AccessLayout({ mode, preview, children }: AccessLayoutProps) {
  const login = mode === 'login'
  return (
    <main className="auth-wrap enrollment" data-access={mode}>
      <header className="enroll-top">
        <Brand />
        <Link className="btn btn-secondary" href={login ? '/signup' : '/login'}>
          {login ? 'Sign up' : 'Sign in'} <ArrowUpRight size={16} />
        </Link>
        <ThemeControl />
      </header>
      <div className="enroll-layout">
        <section className="enroll-preview" aria-label={login ? 'Workspace preview' : 'Student pass preview'}>
          <svg
            className="transit-plan"
            viewBox="0 0 500 640"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id="district"
                width="140"
                height="120"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-28)"
              >
                <path
                  d="M0 4H140M4 0V120M70 0V120M0 68H140M36 4V42H70M70 92H140M107 4V68"
                  fill="none"
                  stroke="#42464b"
                  strokeWidth="3"
                />
              </pattern>
            </defs>
            <rect width="500" height="640" fill="url(#district)" />
            <path
              d="M-20 188L295 21Q328 5 343 37L390 131Q398 146 416 136L530 78M-20 510L106 445Q138 429 151 464L210 580Q226 611 256 595L520 456"
              stroke="#777b82"
              strokeWidth="10"
              fill="none"
            />
            <path
              d="M-10 435H64Q89 435 89 460V509Q89 533 113 533H344Q378 533 378 499V176Q378 145 405 119L530 -6"
              fill="none"
              stroke="#ffcb45"
              strokeWidth="5"
            />
            {[
              [89, 475],
              [246, 533],
              [378, 450],
              [378, 178],
              [458, 66],
            ].map(([cx, cy]) => (
              <circle key={cy} cx={cx} cy={cy} r="9" stroke="#ffc933" strokeWidth="4" fill="#191c20" />
            ))}
          </svg>

          {preview}
        </section>
        <section className="register-fields" aria-labelledby="access-heading">
          {children}
        </section>
      </div>
    </main>
  )
}
