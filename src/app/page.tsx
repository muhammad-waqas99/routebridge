import Link from 'next/link'

export default function Home() {
  return (
    <main className="landing">
      <nav className="landing-nav">
        <Link className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">↗</span>
          <span className="brand-copy"><span className="brand-name">RouteBridge</span><span className="brand-sub">COLLEGE TRANSPORT</span></span>
        </Link>
        <div className="landing-links"><a href="#how-it-works">How it works</a><a href="#roles">For each role</a><Link className="btn btn-secondary btn-small" href="/login">Sign in</Link></div>
      </nav>

      <section className="landing-hero">
        <div>
          <div className="hero-kicker">APPROVED TRANSPORT, WHEN PLANS CHANGE</div>
          <h1>Get to campus when your usual bus is <em>missed.</em></h1>
          <p>RouteBridge connects verified students with approved college, partner and emergency transport alternatives. Every request follows the college approval and seat-availability rules.</p>
          <div className="landing-actions"><Link className="btn btn-primary" href="/login">Sign in to RouteBridge</Link><Link className="btn btn-secondary" href="/signup">Create student account</Link></div>
          <div className="landing-proof"><span>✓ Verified student access</span><span>✓ Approval-based bookings</span><span>✓ No ticket checkout</span></div>
        </div>
        <div className="landing-preview" aria-label="RouteBridge dashboard preview">
          <div className="preview-window"><div className="preview-top"><span className="preview-dot"/><span className="preview-dot"/><span className="preview-dot"/></div><div className="preview-content"><div className="preview-title">Your transport overview</div><div className="preview-kpis"><div className="preview-kpi"><small>Verification</small><strong>Verified</strong></div><div className="preview-kpi"><small>Next departure</small><strong>07:40</strong></div><div className="preview-kpi"><small>Seats</small><strong>4 available</strong></div></div><div className="preview-route"><div><strong>Northbridge Express Route</strong><small>Market Stop → College Gate · 25 min</small></div><span className="preview-status">Approved</span></div><div className="preview-map"><svg viewBox="0 0 460 120" fill="none" aria-hidden="true"><path d="M25 92C110 80 130 30 213 51c73 19 92 1 222-28" stroke="#f4c542" strokeWidth="4"/><circle cx="25" cy="92" r="6" fill="#142d4e"/><circle cx="213" cy="51" r="6" fill="#142d4e"/><circle cx="435" cy="23" r="6" fill="#142d4e"/></svg></div></div></div>
        </div>
      </section>

      <section className="landing-section" id="how-it-works"><div className="section-head"><div className="eyebrow">A CONTROLLED TRANSPORT WORKFLOW</div><h2>One place for the decision that matters.</h2><p>RouteBridge keeps student eligibility, transport options, approvals and boarding updates connected.</p></div><div className="feature-grid"><article className="feature"><div className="feature-symbol">✓</div><h3>Verified access</h3><p>College verification controls who can access transport and request a fallback seat.</p></article><article className="feature"><div className="feature-symbol">↗</div><h3>Prioritised alternatives</h3><p>Same-college routes come first, followed by approved partners, emergency help and public information.</p></article><article className="feature"><div className="feature-symbol">▣</div><h3>Clear accountability</h3><p>College teams, operators, drivers and guardians see the updates relevant to their role.</p></article></div></section>

      <section className="landing-section landing-band" id="roles"><div className="section-head"><div className="eyebrow">ROLE-BASED WORKSPACES</div><h2>Every decision has an owner.</h2></div><div className="steps-grid"><div className="step-card"><b>01 · STUDENT</b><h3>Request help</h3><p>Find routes, report a missed bus and follow the booking status.</p></div><div className="step-card"><b>02 · COLLEGE</b><h3>Approve eligibility</h3><p>Verify students, review requests and manage incidents.</p></div><div className="step-card"><b>03 · OPERATOR</b><h3>Run service</h3><p>Maintain vehicles, drivers, routes, stops and trips.</p></div><div className="step-card"><b>04 · DRIVER</b><h3>Update boarding</h3><p>Use the manifest and record trip progress and incidents.</p></div></div></section>

      <footer className="landing-footer"><span>RouteBridge · HackOdisha MVP</span><span>Fictional demo transport data · No live GPS</span></footer>
    </main>
  )
}
