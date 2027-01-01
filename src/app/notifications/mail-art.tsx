export function MailArt({ read }: { read: boolean }) {
  return (
    <svg className="inbox-art" viewBox="0 0 200 158" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="inbox-paper" x1="0" x2="0.2" y1="0" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#c3ddff" />
        </linearGradient>
        <linearGradient id="inbox-flap" x1="0" x2="1" y1="0" y2="1">
          <stop stopColor="#72bbff" />
          <stop offset="1" stopColor="#1251cf" />
        </linearGradient>
      </defs>
      <circle cx="103" cy="85" r="70" fill="white" opacity=".2" />
      <circle cx="103" cy="85" r="79" stroke="white" strokeDasharray="3 6" opacity=".6" />
      <ellipse cx="105" cy="141" rx="67" ry="6" fill="#263d68" opacity=".15" />
      <g transform="rotate(-9 100 80)">
        <path fill="#134db6" d="M39 63 94 20q6-4 12 0l55 43v64q0 9-9 9H48q-9 0-9-9Z" />
        <rect x="53" y={read ? 21 : 35} width="94" height="89" rx="9" fill="url(#inbox-paper)" />
        <g transform={read ? 'translate(0 -12)' : undefined}>
          <path d="M70 53h32" stroke="#255ca4" strokeWidth="6" strokeLinecap="round" />
          <path d="M70 67h54m-54 12h40" stroke="#96b9e8" strokeWidth="5" strokeLinecap="round" />
        </g>
        <path d="M39 63 100 105l61-42v63q0 10-10 10H49q-10 0-10-10Z" fill="url(#inbox-flap)" />
        <path d="m40 130 54-36q6-4 12 0l54 36q-2 6-10 6H50q-8 0-10-6Z" fill="#2167da" />
        <path d="m41 130 53-36q6-4 12 0l53 36" stroke="#8dc8ff" strokeWidth="1.5" />
        <circle cx="149" cy="47" r="21" stroke="white" strokeWidth="4" fill={read ? '#0a9964' : '#f65338'} />
        {read ? (
          <path
            d="m139 47 7 7 13-15"
            stroke="white"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <circle cx="149" cy="47" r="7" fill="white" />
        )}
      </g>
      <path d="m31 22 3 9 9 3-9 3-3 10-3-10-9-3 9-3zm150 65 2 7 7 2-7 3-2 7-3-7-7-3 7-2Z" fill="#fff" />
    </svg>
  )
}
