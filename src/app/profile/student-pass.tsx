'use client'

import { BadgeCheck, BusFront, Maximize2, X } from 'lucide-react'
import { useRef } from 'react'

import { CopyValue } from './copy-value'

interface PassDetails {
  fullName: string
  college: string
  number: string
  verified: boolean
}

function PassTrack() {
  return (
    <div className="profile-track" aria-hidden="true">
      <svg viewBox="0 0 420 80" preserveAspectRatio="none">
        <path d="M-10 15H40Q52 15 62 25L102 65Q112 75 124 75H225Q237 75 247 65L298 14Q308 4 320 4H430" />
        <path d="M-10 64H130Q142 64 152 54L186 20Q196 10 208 10H244Q256 10 266 20L308 62Q318 72 330 72H430" />
        <path d="M-10 46H84Q96 46 106 36L117 25Q127 15 139 15H160Q172 15 182 25L202 45Q212 55 224 55H315Q327 55 337 45L350 32Q360 22 372 22H430" />
      </svg>
      {[[44, 46], [140, 15], [291, 55], [387, 22]].map(([x, y]) => (
        <i key={x} style={{ left: `${x / 420 * 100}%`, top: `${y / 80 * 100}%` }} />
      ))}
      <span><BusFront size={23} /></span>
    </div>
  )
}

export function StudentPass({ fullName, college, number, verified }: PassDetails) {
  const dialog = useRef<HTMLDialogElement>(null)
  const initials = fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  function pass(expanded: boolean) {
    return (
      <div className="profile-pass">
        <div className="profile-heading">
          <h2>Student pass</h2>
          <button type="button" aria-label={expanded ? 'Close student pass' : 'Expand student pass'}
            onClick={() => expanded ? dialog.current?.close() : dialog.current?.showModal()}>
            {expanded ? <X size={20} /> : <Maximize2 size={18} />}
          </button>
        </div>
        <PassTrack />
        <div className="profile-identity">
          <span aria-hidden="true">{initials}</span>
          <div><strong>{fullName}</strong>{college}</div>
        </div>
        <div className="profile-number">
          <div><span>Student number</span>{number}</div>
          <CopyValue label="student number" value={number} />
          {verified && <span className="profile-verified"><BadgeCheck size={17} /> Verified</span>}
        </div>
      </div>
    )
  }

  return (
    <section className="profile-pass-slot">
      {pass(false)}
      <dialog aria-label="Student pass" ref={dialog} onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close()
      }}>
        {pass(true)}
      </dialog>
    </section>
  )
}
