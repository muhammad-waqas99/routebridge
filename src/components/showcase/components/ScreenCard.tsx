import React from 'react';
import { SCREENS } from '../data/storyData';
import { MiniRouteMap, StatusBadge } from './Icons';

interface ScreenCardProps {
  screenKey: keyof typeof SCREENS;
  onEnlarge?: (screenKey: keyof typeof SCREENS, triggerEl: HTMLElement) => void;
  interactive?: boolean;
}

export const ScreenCard: React.FC<ScreenCardProps> = ({
  screenKey,
  onEnlarge,
  interactive = true,
}) => {
  const spec = SCREENS[screenKey];
  if (!spec) return null;

  const handleOpen = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive || !onEnlarge) return;
    onEnlarge(screenKey, e.currentTarget);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!interactive || !onEnlarge) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onEnlarge(screenKey, e.currentTarget);
    }
  };

  return (
    <div
      className="scr"
      tabIndex={interactive ? 0 : undefined}
      role={interactive ? 'button' : undefined}
      aria-label={interactive ? `Enlarge screen: ${spec.title}` : undefined}
      onClick={handleOpen}
      onKeyDown={handleKeyDown}
    >
      {interactive && <span className="sl">{spec.roleLabel} · Inspect screen</span>}
      <div className="sb">
        <h4>{spec.title}</h4>
        {spec.hasMap && <MiniRouteMap />}
        <ul>
          {spec.rows.map(([label, sub, kind, badgeText]) => (
            <li key={label + sub}>
              <span>
                {label}
                <small>{sub}</small>
              </span>
              <StatusBadge kind={kind} label={badgeText} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};



