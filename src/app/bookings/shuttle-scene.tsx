export function ShuttleScene() {
  return (
    <svg
      viewBox="0 0 300 160"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
      className="shuttle-scene"
      fill="none"
    >
      <circle className="shuttle-sun" cx="191" cy="82" r="66" fill="#fff1ae" />
      <g className="shuttle-moon" fill="#fff1ae">
        <path d="M193 8a23 23 0 1 0 23 32A24 24 0 0 1 193 8Z" />
        <path d="M94 16l2 6 6 2-6 2-2 6-2-6-6-2 6-2zm158-5 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
        <circle cx="151" cy="13" r="1.8" />
        <circle cx="64" cy="35" r="2" />
        <circle cx="219" cy="5" r="1.8" />
      </g>
      <path
        fill="var(--skyline,#f4af31)"
        d="M0 133V97h19V78h19V60h10V48h8v12h11v36h13V74h29V49h13V32h9V22h5v10h8v17h6v56h48V83h21V66h17V41h7v-8h4v8h12v58h9V68h12V57h10v11h10v65Z"
      />
      <path
        d="M45 70v21m7-21v21m7-21v21m59-34v15m7-15v15m7-15v15m111-25v34m7-34v34"
        stroke="#ffdb70"
        strokeWidth="3"
        strokeDasharray="5 3"
      />
      <path
        className="shuttle-sun"
        d="M14 37h42m-9-8h29m144-13h29m-5 8h20"
        stroke="#fff4c5"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M7 137h293v23H7z" fill="var(--road,#efae32)" />
      <path d="M23 136h277M55 147h48m35 0h48m35 0h48" stroke="#fff1ac" strokeWidth="2" />
      <path
        d="M35 135v-33m0-11c-16-1-21 30 0 30s16-29 0-30Zm240 44v-32m0-18c-14 0-25 34 0 34s14-34 0-34Z"
        fill="var(--trees,#9c701f)"
        stroke="var(--trees,#9c701f)"
        strokeWidth="3"
      />
      <ellipse cx="155" cy="137" rx="104" ry="5" fill="#805720" opacity=".42" />
      <g stroke="#18283b" strokeWidth="2.5" strokeLinejoin="round">
        <path d="M103 70v-8h80l9 8" fill="#fff9e3" />
        <path d="M62 122V79q0-10 10-10h144q13 0 17 13l9 27v18H62Z" fill="#fff9e3" />
        <path d="M63 77h167l10 28H63Z" fill="#19314b" />
        <path d="M72 82h108v18H72zm139 0h15l6 18h-21Z" fill="#82b6c7" />
        <path d="M82 83h10l-10 16H73zm48 0h14l-10 16h-14zm91 0h5l-9 16h-5z" fill="#c3e2e4" stroke="none" />
        <path d="M99 81v20m27-20v20m27-20v20" />
        <path d="M62 112h180v14H62Z" fill="#3575db" stroke="none" />
        <path d="M188 81h16v44h-16Z" fill="#719fae" />
        <path d="M196 82v42M62 126h180m-5-41h8v10" strokeLinecap="round" />
        <path d="M61 109h6v9h-6z" fill="#fc7458" />
        <path d="M234 110h8v8h-8z" fill="#ffe780" />
        {[92, 218].map((x) => (
          <g key={x}>
            <circle cx={x} cy="126" r="12" fill="#243344" />
            <circle cx={x} cy="126" r="6" fill="#f5f3dd" />
          </g>
        ))}
      </g>
    </svg>
  )
}
