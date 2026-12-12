import Link from 'next/link'

import { Brand } from '@/components/layout/brand'
import { ThemeControl } from '@/components/layout/theme-control'

export default function Home() {
  return (
    <main className="landing">
      <nav className="landing-nav">
        <Brand />
        <div className="landing-links">
          <a href="#how-it-works">How it works</a>
          <a href="#safety">Safety and approval</a>
          <a href="#roles">For each role</a>
          <ThemeControl />
          <Link className="btn btn-quiet btn-small" href="/login">Sign in</Link>
          <Link className="btn btn-primary btn-small" href="/signup">Get started</Link>
        </div>
      </nav>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <div className="hero-kicker">COLLEGE TRANSPORT, WITH A BACKUP PLAN</div>
          <h1>Missed your shuttle?<br /><em>There&apos;s a way forward.</em></h1>
          <p>RouteBridge connects verified students to approved fallback transport when their regular college shuttle is missed. Clear choices, checked seats, and a college team in control.</p>
          <div className="landing-actions">
            <Link className="btn btn-primary" href="/signup">Create a student account <span aria-hidden="true">→</span></Link>
            <Link className="btn btn-secondary" href="/login">Explore the demo</Link>
          </div>
          <div className="landing-proof"><span>✓ Verified colleges</span><span>✓ Approval before boarding</span><span>✓ Availability checked</span></div>
        </div>
        <Link href="/login" className="landing-preview" aria-label="Open RouteBridge sign in">
          <div className="preview-window">
            <div className="preview-top"><span className="preview-dot" /><span className="preview-dot" /><span className="preview-dot" /><span className="preview-window-label">RouteBridge · Student overview</span></div>
            <div className="preview-content">
              <div className="preview-title">Your transport for today</div>
              <div className="preview-kpis">
                <div className="preview-kpi"><small>VERIFICATION</small><strong>Verified</strong></div>
                <div className="preview-kpi"><small>REGULAR SHUTTLE</small><strong>07:15</strong></div>
                <div className="preview-kpi"><small>FALLBACK SEATS</small><strong>4 ready</strong></div>
              </div>
              <div className="preview-route"><span><strong>Northbridge Express Route</strong><small>07:40 · 25 min · 4 seats available</small></span><span className="preview-status">APPROVED ROUTE</span></div>
              <div className="preview-map">
                <svg viewBox="0 0 440 90" fill="none" aria-hidden="true"><path d="M25 65C110 65 94 25 180 25s75 44 127 35 66-36 108-36" stroke="#80a9df" strokeWidth="2" strokeDasharray="4 5" /><circle cx="25" cy="65" r="5" fill="white" stroke="#4f82c8" strokeWidth="2" /><circle cx="180" cy="25" r="5" fill="white" stroke="#4f82c8" strokeWidth="2" /><circle cx="307" cy="60" r="5" fill="white" stroke="#4f82c8" strokeWidth="2" /><circle cx="415" cy="24" r="6" fill="#3478d2" stroke="white" strokeWidth="2" /></svg>
              </div>
            </div>
          </div>
        </Link>
      </section>

      <section className="landing-band" id="how-it-works">
        <div className="landing-section">
          <div className="section-head"><div className="eyebrow">A CONTROLLED FALLBACK</div><h2>Help that follows the right order.</h2><p>Students see choices that respect college policy and transport availability. Public options stay informational.</p></div>
          <div className="steps-grid">
            <article className="step-card"><b>01</b><h3>Report a missed shuttle</h3><p>Tell your college which trip you missed and when you need to arrive.</p></article>
            <article className="step-card"><b>02</b><h3>Review eligible choices</h3><p>Same-college routes appear first, followed by active partner options.</p></article>
            <article className="step-card"><b>03</b><h3>Request a seat</h3><p>Availability is checked and the responsible college reviews the request.</p></article>
            <article className="step-card"><b>04</b><h3>Board when approved</h3><p>The driver sees the approved manifest and confirms boarding.</p></article>
          </div>
        </div>
      </section>

      <section className="landing-section" id="safety">
        <div className="section-head"><div className="eyebrow">BUILT AROUND TRUST</div><h2>Every option has a clear status.</h2><p>RouteBridge makes approval, availability, and transport information visible to students and their support teams.</p></div>
        <div className="feature-grid">
          <article className="feature"><span className="feature-symbol">✓</span><h3>Verified people and colleges</h3><p>Student identity and active college enrollment shape who can request a seat.</p></article>
          <article className="feature"><span className="feature-symbol">↗</span><h3>Approved fallback routes</h3><p>Same-college and active partner routes keep requests within managed transport.</p></article>
          <article className="feature"><span className="feature-symbol">✓</span><h3>Availability before approval</h3><p>Seat status is rechecked as the college team reviews the request.</p></article>
          <article className="feature"><span className="feature-symbol">◉</span><h3>Shared trip updates</h3><p>Students, guardians, drivers, and admins see the updates relevant to their role.</p></article>
          <article className="feature"><span className="feature-symbol">⌖</span><h3>Clear stop sequences</h3><p>Pickup points and scheduled times are easy to scan on any screen.</p></article>
          <article className="feature"><span className="feature-symbol">▣</span><h3>Public transport stays informative</h3><p>Timetables and fares can help plan, while ticket purchase stays outside RouteBridge.</p></article>
        </div>
      </section>

      <section className="landing-band" id="roles">
        <div className="landing-section">
          <div className="section-head"><div className="eyebrow">ONE NETWORK, CLEAR RESPONSIBILITIES</div><h2>Designed for everyone in the journey.</h2><p>Each role gets the information and actions needed to support organized college transport.</p></div>
          <div className="feature-grid">
            <article className="feature"><h3>Students</h3><p>Request eligible seats and follow the approval and boarding status.</p></article>
            <article className="feature"><h3>Parents and guardians</h3><p>Follow a linked student&apos;s trip and request status.</p></article>
            <article className="feature"><h3>Drivers and operators</h3><p>Manage manifests, vehicles, routes, stops and trip status.</p></article>
            <article className="feature"><h3>College administrators</h3><p>Verify students, approve requests and manage incidents.</p></article>
            <article className="feature"><h3>Partner administrators</h3><p>Manage shared transport agreements and partner capacity.</p></article>
            <article className="feature"><h3>Platform administrators</h3><p>Review public information, audit activity and system oversight.</p></article>
          </div>
          <div className="notice" style={{ marginTop: 18 }}><span className="notice-icon">i</span><span>RouteBridge does not offer payments, public ticket sales, live GPS, or live traffic. Public transport content is informational only.</span></div>
        </div>
      </section>

      <footer className="landing-footer"><span>© 2026 RouteBridge · College transportation coordination</span><span>Verified colleges · approved requests · clear trip updates</span></footer>
    </main>
  )
}
