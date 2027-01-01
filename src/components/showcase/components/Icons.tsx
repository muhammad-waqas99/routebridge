import React from 'react';
import type { StatusKind } from '../data/storyData';

export const BrandMark: React.FC = () => (
  <svg width="32" height="32" viewBox="0 0 48 48" aria-hidden="true">
    <rect width="48" height="48" rx="10" fill="#F4C542" />
    <path
      d="M12 31 C16 15 32 15 36 31"
      fill="none"
      stroke="#111111"
      strokeWidth="4"
      strokeLinecap="round"
    />
    <circle cx="12" cy="31" r="4" fill="#111111" />
    <circle cx="36" cy="31" r="4" fill="#111111" />
  </svg>
);

export const StatusIcon: React.FC<{ kind: StatusKind | 'check' }> = ({ kind }) => {
  const normalizedKind = kind === 'success' ? 'check' : kind;
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      {normalizedKind === 'check' && <path d="M20 6 9 17l-5-5" />}
      {normalizedKind === 'pending' && (
        <>
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </>
      )}
      {normalizedKind === 'info' && (
        <>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </>
      )}
      {normalizedKind === 'warning' && (
        <>
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </>
      )}
      {normalizedKind === 'error' && (
        <>
          <path d="M12 16h.01" />
          <path d="M12 8v4" />
          <path d="M15.312 2a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586l-4.688-4.688A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2z" />
        </>
      )}
      {normalizedKind === 'rejected' && (
        <>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </>
      )}
    </svg>
  );
};

export const StatusBadge: React.FC<{ kind: StatusKind; label: string }> = ({ kind, label }) => (
  <span className={`st ${kind}`}>
    <StatusIcon kind={kind} />
    {label}
  </span>
);

export const MiniRouteMap: React.FC = () => (
  <svg
    className="mini"
    viewBox="0 0 300 110"
    role="img"
    aria-label="Route map with three stops and the college"
  >
    <rect width="300" height="110" fill="var(--muted)" />
    <path
      d="M20 80 C80 30 140 90 200 55 L270 36"
      fill="none"
      stroke="var(--stop-stroke)"
      strokeWidth="10"
      strokeLinecap="round"
    />
    <path
      d="M20 80 C80 30 140 90 200 55 L270 36"
      fill="none"
      stroke="#F4C542"
      strokeWidth="5"
      strokeLinecap="round"
    />
    <g fill="var(--surface)" stroke="var(--stop-stroke)" strokeWidth="3">
      <circle cx="20" cy="80" r="7" />
      <circle cx="92" cy="58" r="7" />
      <circle cx="170" cy="72" r="7" />
    </g>
    <rect x="262" y="18" width="24" height="28" rx="3" fill="var(--destination-fill)" />
    <text x="12" y="102" fontSize="10" fill="var(--fg-muted)">
      Stop 1
    </text>
    <text x="82" y="48" fontSize="10" fill="var(--fg-muted)">
      Stop 2
    </text>
    <text x="160" y="96" fontSize="10" fill="var(--fg-muted)">
      Stop 3
    </text>
  </svg>
);

const CampusMap = () => (
  <div id="bg" aria-hidden="true">
    <svg>
      <defs>
        <pattern id="pt" width="720" height="720" patternUnits="userSpaceOnUse">
          <rect width="720" height="720" fill="var(--map-ground)" />

          {/* Subtle survey block grid */}
          <g stroke="var(--border)" strokeWidth="1" strokeOpacity="0.28">
            <path d="M0 180H720 M0 360H720 M0 540H720 M180 0V720 M360 0V720 M540 0V720" />
          </g>

          {/* Campus sidewalks & arterial roadbeds + curb borders + lane dashes */}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M0 160H720 M0 470H720 M210 0V720 M530 0V720"
              stroke="var(--muted)"
              strokeWidth="54"
              strokeOpacity="0.6"
            />
            <path
              d="M0 160H720 M0 470H720 M210 0V720 M530 0V720"
              stroke="var(--border-strong)"
              strokeWidth="44"
              strokeOpacity="0.56"
            />
            <path
              d="M0 160H720 M0 470H720 M210 0V720 M530 0V720"
              stroke="var(--map-road)"
              strokeWidth="36"
            />
            <path
              d="M0 160H720 M0 470H720 M210 0V720 M530 0V720"
              stroke="var(--fg-muted)"
              strokeWidth="1.5"
              strokeDasharray="12 14"
              strokeOpacity="0.42"
            />
          </g>

          {/* Campus Roundabout & Landscaped Island */}
          <circle
            cx="530"
            cy="470"
            r="44"
            fill="var(--map-road)"
            stroke="var(--border-strong)"
            strokeWidth="3"
            strokeOpacity="0.72"
          />
          <circle
            cx="530"
            cy="470"
            r="31"
            fill="none"
            stroke="var(--fg-muted)"
            strokeWidth="1.5"
            strokeDasharray="8 10"
            strokeOpacity="0.52"
          />
          <circle
            cx="530"
            cy="470"
            r="16"
            fill="var(--accent)"
            fillOpacity="0.24"
            stroke="var(--border-strong)"
            strokeWidth="1.5"
          />

          {/* Crosswalk Zebra Stripes */}
          <g fill="var(--fg-muted)" fillOpacity="0.34">
            <rect x="196" y="132" width="5" height="10" rx="1" />
            <rect x="204" y="132" width="5" height="10" rx="1" />
            <rect x="212" y="132" width="5" height="10" rx="1" />
            <rect x="220" y="132" width="5" height="10" rx="1" />

            <rect x="196" y="178" width="5" height="10" rx="1" />
            <rect x="204" y="178" width="5" height="10" rx="1" />
            <rect x="212" y="178" width="5" height="10" rx="1" />
            <rect x="220" y="178" width="5" height="10" rx="1" />

            <rect x="516" y="132" width="5" height="10" rx="1" />
            <rect x="524" y="132" width="5" height="10" rx="1" />
            <rect x="532" y="132" width="5" height="10" rx="1" />
            <rect x="540" y="132" width="5" height="10" rx="1" />

            <rect x="196" y="442" width="5" height="10" rx="1" />
            <rect x="204" y="442" width="5" height="10" rx="1" />
            <rect x="212" y="442" width="5" height="10" rx="1" />
            <rect x="220" y="442" width="5" height="10" rx="1" />
          </g>

          {/* Campus Block Grounds */}
          <g fill="var(--muted)" fillOpacity="0.44" stroke="var(--border)" strokeWidth="1">
            <rect x="24" y="24" width="154" height="104" rx="8" />
            <rect x="244" y="24" width="252" height="104" rx="8" />
            <rect x="564" y="24" width="134" height="104" rx="8" />

            <rect x="24" y="196" width="154" height="240" rx="8" />
            <rect x="244" y="196" width="252" height="130" rx="8" />
            <rect x="564" y="344" width="134" height="94" rx="8" />

            <rect x="24" y="504" width="154" height="184" rx="8" />
            <rect x="244" y="504" width="218" height="184" rx="8" />
            <rect x="586" y="504" width="112" height="184" rx="8" />
          </g>

          {/* Campus Green Quads + Courtyard Plaza + Walkways */}
          <rect
            x="244"
            y="344"
            width="252"
            height="94"
            rx="8"
            fill="var(--accent)"
            fillOpacity="0.11"
            stroke="var(--border)"
            strokeWidth="1"
          />
          <path
            d="M254 391H486 M370 352V430"
            stroke="var(--border-strong)"
            strokeWidth="2.5"
            strokeOpacity="0.55"
          />
          <circle cx="370" cy="391" r="14" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
          <circle cx="370" cy="391" r="6" fill="var(--primary)" fillOpacity="0.32" stroke="var(--border-strong)" strokeWidth="1" />
          <rect
            x="564"
            y="196"
            width="134"
            height="130"
            rx="8"
            fill="var(--accent)"
            fillOpacity="0.1"
            stroke="var(--border)"
            strokeWidth="1"
          />

          {/* Campus Bike Racks & Courtyard Benches */}
          <g stroke="var(--border-strong)" strokeWidth="1.2" opacity="0.72">
            <line x1="256" y1="316" x2="282" y2="316" />
            <line x1="260" y1="312" x2="260" y2="320" />
            <line x1="268" y1="312" x2="268" y2="320" />
            <line x1="276" y1="312" x2="276" y2="320" />
            <rect x="330" y="356" width="16" height="4" rx="1" fill="var(--muted)" />
            <rect x="394" y="356" width="16" height="4" rx="1" fill="var(--muted)" />
          </g>

          {/* Campus Roadside Shuttle Shelter Bays + Waiting Benches + Curb Markings */}
          <g opacity="0.82">
            <rect x="176" y="256" width="16" height="44" rx="3" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1" />
            <rect x="188" y="258" width="3" height="40" rx="1" fill="var(--primary)" fillOpacity="0.65" />
            <rect x="180" y="268" width="5" height="20" rx="1" fill="var(--border-strong)" />
            <rect x="502" y="256" width="16" height="44" rx="3" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1" />
            <rect x="503" y="258" width="3" height="40" rx="1" fill="var(--primary)" fillOpacity="0.65" />
            <rect x="509" y="268" width="5" height="20" rx="1" fill="var(--border-strong)" />
            <rect x="336" y="438" width="52" height="14" rx="3" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1" />
            <rect x="340" y="449" width="44" height="2.5" rx="1" fill="var(--primary)" fillOpacity="0.65" />
            <rect x="200" y="274" width="3" height="14" rx="1" fill="var(--primary)" fillOpacity="0.45" />
            <rect x="521" y="274" width="3" height="14" rx="1" fill="var(--primary)" fillOpacity="0.45" />
            <rect x="355" y="460" width="14" height="3" rx="1" fill="var(--primary)" fillOpacity="0.45" />
          </g>

          {/* Detailed Low-Contrast Campus Buildings (Floor divisions, roofs, windows, doors, college signs) */}
          {/* Building A: West Academic Block */}
          <g opacity="0.74">
            <rect x="40" y="42" width="122" height="72" rx="4" fill="var(--map-shadow)" />
            <rect x="36" y="36" width="122" height="72" rx="4" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1" />
            <rect x="42" y="40" width="110" height="16" rx="2" fill="var(--muted)" stroke="var(--border)" strokeWidth="1" />
            <rect x="50" y="43" width="18" height="10" rx="1" fill="var(--border-strong)" />
            <rect x="74" y="43" width="18" height="10" rx="1" fill="var(--border-strong)" />
            <rect x="128" y="43" width="16" height="10" rx="1" fill="var(--border-strong)" />
            <line x1="36" y1="70" x2="158" y2="70" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="36" y1="88" x2="158" y2="88" stroke="var(--border-strong)" strokeWidth="1" />
            <g fill="var(--map-window)">
              <rect x="44" y="60" width="10" height="7" rx="1" />
              <rect x="60" y="60" width="10" height="7" rx="1" />
              <rect x="76" y="60" width="10" height="7" rx="1" />
              <rect x="92" y="60" width="10" height="7" rx="1" />
              <rect x="108" y="60" width="10" height="7" rx="1" />
              <rect x="124" y="60" width="10" height="7" rx="1" fill="var(--accent)" fillOpacity="0.22" />
              <rect x="140" y="60" width="10" height="7" rx="1" />
              <rect x="44" y="76" width="10" height="8" rx="1" />
              <rect x="60" y="76" width="10" height="8" rx="1" />
              <rect x="76" y="76" width="10" height="8" rx="1" fill="var(--primary)" fillOpacity="0.24" />
              <rect x="108" y="76" width="10" height="8" rx="1" />
              <rect x="124" y="76" width="10" height="8" rx="1" />
              <rect x="140" y="76" width="10" height="8" rx="1" />
            </g>
            <rect x="86" y="92" width="16" height="16" rx="1" fill="var(--map-ground)" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="94" y1="92" x2="94" y2="108" stroke="var(--border-strong)" strokeWidth="1" />
            <text x="97" y="51" fontSize="6.5" fontWeight="600" textAnchor="middle" fill="var(--fg-muted)" letterSpacing="0.06em">
              NORTHBRIDGE HALL
            </text>
          </g>

          {/* Building B: Central Library Wing */}
          <g opacity="0.74">
            <rect x="266" y="42" width="212" height="72" rx="4" fill="var(--map-shadow)" />
            <rect x="260" y="36" width="212" height="72" rx="4" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1" />
            <rect x="268" y="41" width="196" height="16" rx="2" fill="var(--muted)" stroke="var(--border)" strokeWidth="1" />
            <rect x="330" y="44" width="72" height="10" rx="1" fill="var(--map-ground)" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="260" y1="71" x2="472" y2="71" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="260" y1="89" x2="472" y2="89" stroke="var(--border-strong)" strokeWidth="1" />
            <g fill="var(--map-window)">
              <rect x="272" y="61" width="12" height="7" rx="1" />
              <rect x="292" y="61" width="12" height="7" rx="1" />
              <rect x="312" y="61" width="12" height="7" rx="1" />
              <rect x="332" y="61" width="12" height="7" rx="1" fill="var(--primary)" fillOpacity="0.24" />
              <rect x="352" y="61" width="12" height="7" rx="1" />
              <rect x="372" y="61" width="12" height="7" rx="1" />
              <rect x="392" y="61" width="12" height="7" rx="1" />
              <rect x="412" y="61" width="12" height="7" rx="1" />
              <rect x="432" y="61" width="12" height="7" rx="1" />
              <rect x="452" y="61" width="12" height="7" rx="1" />
              <rect x="272" y="77" width="12" height="8" rx="1" />
              <rect x="292" y="77" width="12" height="8" rx="1" />
              <rect x="312" y="77" width="12" height="8" rx="1" />
              <rect x="392" y="77" width="12" height="8" rx="1" />
              <rect x="412" y="77" width="12" height="8" rx="1" fill="var(--accent)" fillOpacity="0.28" />
              <rect x="432" y="77" width="12" height="8" rx="1" />
              <rect x="452" y="77" width="12" height="8" rx="1" />
            </g>
            <rect x="352" y="92" width="28" height="16" rx="1" fill="var(--map-ground)" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="366" y1="92" x2="366" y2="108" stroke="var(--border-strong)" strokeWidth="1" />
            <text x="366" y="51" fontSize="6.5" fontWeight="600" textAnchor="middle" fill="var(--fg-muted)" letterSpacing="0.06em">
              CAMPUS LIBRARY
            </text>
          </g>

          {/* Building C: East Gatehouse */}
          <g opacity="0.74">
            <rect x="582" y="44" width="96" height="66" rx="4" fill="var(--map-shadow)" />
            <rect x="578" y="38" width="96" height="66" rx="4" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1" />
            <rect x="586" y="43" width="80" height="14" rx="2" fill="var(--muted)" />
            <line x1="578" y1="70" x2="674" y2="70" stroke="var(--border-strong)" strokeWidth="1" />
            <g fill="var(--map-window)">
              <rect x="588" y="60" width="12" height="7" rx="1" />
              <rect x="608" y="60" width="12" height="7" rx="1" fill="var(--primary)" fillOpacity="0.2" />
              <rect x="628" y="60" width="12" height="7" rx="1" />
              <rect x="648" y="60" width="12" height="7" rx="1" />
            </g>
            <rect x="618" y="88" width="16" height="16" rx="1" fill="var(--map-ground)" stroke="var(--border-strong)" strokeWidth="1" />
            <text x="626" y="52" fontSize="6" fontWeight="600" textAnchor="middle" fill="var(--fg-muted)" letterSpacing="0.05em">
              EAST GATE
            </text>
          </g>

          {/* Building D: Mid-West Engineering Block */}
          <g opacity="0.72">
            <rect x="42" y="216" width="118" height="74" rx="4" fill="var(--map-shadow)" />
            <rect x="38" y="210" width="118" height="74" rx="4" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1" />
            <rect x="44" y="215" width="106" height="14" rx="2" fill="var(--muted)" />
            <line x1="38" y1="244" x2="156" y2="244" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="38" y1="262" x2="156" y2="262" stroke="var(--border-strong)" strokeWidth="1" />
            <g fill="var(--map-window)">
              <rect x="46" y="234" width="10" height="7" rx="1" />
              <rect x="64" y="234" width="10" height="7" rx="1" />
              <rect x="82" y="234" width="10" height="7" rx="1" />
              <rect x="100" y="234" width="10" height="7" rx="1" />
              <rect x="118" y="234" width="10" height="7" rx="1" />
              <rect x="136" y="234" width="10" height="7" rx="1" />
              <rect x="46" y="250" width="10" height="8" rx="1" />
              <rect x="64" y="250" width="10" height="8" rx="1" fill="var(--primary)" fillOpacity="0.2" />
              <rect x="118" y="250" width="10" height="8" rx="1" />
              <rect x="136" y="250" width="10" height="8" rx="1" />
            </g>
            <rect x="88" y="268" width="18" height="16" rx="1" fill="var(--map-ground)" stroke="var(--border-strong)" strokeWidth="1" />
            <text x="97" y="224" fontSize="6" fontWeight="600" textAnchor="middle" fill="var(--fg-muted)" letterSpacing="0.05em">
              SCIENCE BLOCK
            </text>

            <rect x="44" y="314" width="60" height="102" rx="4" fill="var(--map-shadow)" />
            <rect x="40" y="308" width="60" height="102" rx="4" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="40" y1="342" x2="100" y2="342" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="40" y1="376" x2="100" y2="376" stroke="var(--border-strong)" strokeWidth="1" />
            <g fill="var(--map-window)">
              <rect x="48" y="320" width="10" height="14" rx="1" />
              <rect x="65" y="320" width="10" height="14" rx="1" />
              <rect x="82" y="320" width="10" height="14" rx="1" />
              <rect x="48" y="352" width="10" height="14" rx="1" />
              <rect x="65" y="352" width="10" height="14" rx="1" fill="var(--accent)" fillOpacity="0.24" />
              <rect x="82" y="352" width="10" height="14" rx="1" />
            </g>
            <rect x="62" y="394" width="16" height="16" rx="1" fill="var(--map-ground)" stroke="var(--border-strong)" strokeWidth="1" />
          </g>

          {/* Building E: Mid-Central Student Union */}
          <g opacity="0.72">
            <rect x="266" y="216" width="96" height="88" rx="4" fill="var(--map-shadow)" />
            <rect x="260" y="210" width="96" height="88" rx="4" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1" />
            <rect x="268" y="215" width="80" height="14" rx="2" fill="var(--muted)" />
            <line x1="260" y1="248" x2="356" y2="248" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="260" y1="274" x2="356" y2="274" stroke="var(--border-strong)" strokeWidth="1" />
            <g fill="var(--map-window)">
              <rect x="270" y="236" width="12" height="8" rx="1" />
              <rect x="290" y="236" width="12" height="8" rx="1" />
              <rect x="310" y="236" width="12" height="8" rx="1" />
              <rect x="330" y="236" width="12" height="8" rx="1" />
              <rect x="270" y="256" width="12" height="10" rx="1" />
              <rect x="290" y="256" width="12" height="10" rx="1" />
              <rect x="310" y="256" width="12" height="10" rx="1" fill="var(--primary)" fillOpacity="0.22" />
              <rect x="330" y="256" width="12" height="10" rx="1" />
            </g>
            <rect x="300" y="282" width="16" height="16" rx="1" fill="var(--map-ground)" stroke="var(--border-strong)" strokeWidth="1" />
            <text x="308" y="224" fontSize="6" fontWeight="600" textAnchor="middle" fill="var(--fg-muted)" letterSpacing="0.05em">
              STUDENT UNION
            </text>

            <rect x="378" y="216" width="98" height="68" rx="4" fill="var(--map-shadow)" />
            <rect x="374" y="210" width="98" height="68" rx="4" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="374" y1="242" x2="472" y2="242" stroke="var(--border-strong)" strokeWidth="1" />
            <g fill="var(--map-window)">
              <rect x="384" y="226" width="14" height="9" rx="1" />
              <rect x="406" y="226" width="14" height="9" rx="1" />
              <rect x="428" y="226" width="14" height="9" rx="1" />
              <rect x="450" y="226" width="14" height="9" rx="1" />
            </g>
            <rect x="415" y="262" width="16" height="16" rx="1" fill="var(--map-ground)" stroke="var(--border-strong)" strokeWidth="1" />
          </g>

          {/* Building F: South Transit Terminal & Admin */}
          <g opacity="0.74">
            <rect x="266" y="524" width="174" height="78" rx="4" fill="var(--map-shadow)" />
            <rect x="262" y="518" width="174" height="78" rx="4" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1" />
            <rect x="272" y="524" width="154" height="16" rx="2" fill="var(--primary)" fillOpacity="0.18" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="262" y1="556" x2="436" y2="556" stroke="var(--border-strong)" strokeWidth="1" />
            <g fill="var(--map-window)">
              <rect x="274" y="544" width="16" height="8" rx="1" />
              <rect x="298" y="544" width="16" height="8" rx="1" />
              <rect x="322" y="544" width="16" height="8" rx="1" />
              <rect x="366" y="544" width="16" height="8" rx="1" />
              <rect x="390" y="544" width="16" height="8" rx="1" fill="var(--primary)" fillOpacity="0.22" />
              <rect x="414" y="544" width="16" height="8" rx="1" />
            </g>
            <rect x="338" y="580" width="24" height="16" rx="1" fill="var(--map-ground)" stroke="var(--border-strong)" strokeWidth="1" />
            <text x="349" y="534" fontSize="6.5" fontWeight="600" textAnchor="middle" fill="var(--fg-muted)" letterSpacing="0.06em">
              TRANSIT TERMINAL
            </text>

            <rect x="602" y="524" width="76" height="140" rx="4" fill="var(--map-shadow)" />
            <rect x="598" y="518" width="76" height="140" rx="4" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="598" y1="564" x2="674" y2="564" stroke="var(--border-strong)" strokeWidth="1" />
            <line x1="598" y1="612" x2="674" y2="612" stroke="var(--border-strong)" strokeWidth="1" />
            <g fill="var(--map-window)">
              <rect x="610" y="534" width="14" height="16" rx="1" />
              <rect x="632" y="534" width="14" height="16" rx="1" />
              <rect x="652" y="534" width="12" height="16" rx="1" />
              <rect x="610" y="578" width="14" height="16" rx="1" />
              <rect x="632" y="578" width="14" height="16" rx="1" fill="var(--accent)" fillOpacity="0.2" />
              <rect x="652" y="578" width="12" height="16" rx="1" />
            </g>
          </g>

          {/* Street Lights Along Campus Road Curbs */}
          <g>
            {[
              [184, 60],
              [506, 60],
              [184, 134],
              [484, 134],
              [184, 444],
              [484, 444],
              [236, 300],
              [556, 300],
              [236, 610],
              [506, 610],
            ].map(([lx, ly], i) => (
              <g key={`lamp-${i}`}>
                <circle cx={lx} cy={ly} r="14" fill="var(--primary)" fillOpacity="0.07" />
                <circle cx={lx} cy={ly} r="3.5" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1" />
                <circle cx={lx} cy={ly} r="1.5" fill="var(--primary)" fillOpacity="0.85" />
              </g>
            ))}
          </g>

          {/* Campus Trees & Foliage Clusters */}
          <g>
            {[
              [272, 368, 9],
              [312, 414, 8],
              [424, 368, 10],
              [464, 412, 8],
              [592, 236, 9],
              [636, 230, 8],
              [668, 252, 7],
              [608, 294, 9],
              [652, 296, 8],
              [66, 560, 10],
              [124, 594, 9],
              [78, 646, 8],
              [594, 386, 8],
              [656, 386, 9],
              [142, 344, 8],
              [144, 396, 9],
              [494, 540, 8],
              [552, 650, 9],
            ].map(([tx, ty, tr], i) => (
              <g key={`tree-${i}`}>
                <circle cx={tx + 2} cy={ty + 3} r={tr} fill="var(--map-shadow)" />
                <circle
                  cx={tx}
                  cy={ty}
                  r={tr}
                  fill="var(--accent)"
                  fillOpacity="0.28"
                  stroke="var(--border-strong)"
                  strokeWidth="1"
                />
                <circle cx={tx - 2} cy={ty - 2} r={Math.max(3, tr * 0.45)} fill="var(--accent)" fillOpacity="0.34" />
              </g>
            ))}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#pt)" />
    </svg>
    <svg className="city-traffic">

      {/* Subtle Secondary Background Traffic Moving Strictly on Dedicated Campus Arterial Lanes */}
      <g className="bg-traffic-layer">
        {[0, 720, 1440].map((yOff) => (
          <g key={`tr-row-${yOff}`}>
            {/* Eastbound along y = 168 */}
            <g className="bg-car bg-car-east" transform={`translate(0, ${yOff + 168})`}>
              <g>
                <rect x="-12" y="-5" width="24" height="10" rx="3" fill="var(--border-strong)" stroke="var(--fg-muted)" strokeWidth="0.8" />
                <rect x="2" y="-3.5" width="5" height="7" rx="1" fill="var(--map-window)" />
                <circle cx="11.5" cy="-3" r="1" fill="var(--fg)" fillOpacity="0.45" />
                <circle cx="11.5" cy="3" r="1" fill="var(--fg)" fillOpacity="0.45" />
              </g>
            </g>
            {/* Westbound along y = 462 */}
            <g className="bg-car bg-car-west" transform={`translate(0, ${yOff + 462})`}>
              <g>
                <rect x="-12" y="-5" width="24" height="10" rx="3" fill="var(--muted)" stroke="var(--border-strong)" strokeWidth="0.8" />
                <rect x="-7" y="-3.5" width="5" height="7" rx="1" fill="var(--map-window)" />
                <circle cx="-11.5" cy="-3" r="1" fill="var(--fg)" fillOpacity="0.45" />
                <circle cx="-11.5" cy="3" r="1" fill="var(--fg)" fillOpacity="0.45" />
              </g>
            </g>
          </g>
        ))}
        {[202, 538, 922, 1258].map((xPos, idx) => (
          <g
            key={`tr-col-${xPos}`}
            className={`bg-car ${idx % 2 === 0 ? 'bg-car-south' : 'bg-car-north'}`}
            transform={`translate(${xPos}, 0)`}
          >
            <g>
              <rect x="-5" y="-12" width="10" height="24" rx="3" fill="var(--border-strong)" stroke="var(--fg-muted)" strokeWidth="0.8" />
              <rect x="-3.5" y={idx % 2 === 0 ? 2 : -7} width="7" height="5" rx="1" fill="var(--map-window)" />
            </g>
          </g>
        ))}
      </g>
    </svg>
  </div>
);

export const CityMapBackdrop = React.memo(CampusMap);



