import React, { useEffect, useRef } from 'react';
import { SCREENS, STOPS } from '../data/storyData';
import { StatusBadge, StatusIcon } from './Icons';
import { ScreenCard } from './ScreenCard';

interface LightboxModalProps {
  screenKey: keyof typeof SCREENS | null;
  onClose: () => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({ screenKey, onClose }) => {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!screenKey) return;
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screenKey, onClose]);

  if (!screenKey) return null;

  return (
    <div
      className="dlg"
      id="lbx"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dlgb" role="dialog" aria-modal="true" aria-label="Screen preview">
        <button
          ref={closeBtnRef}
          className="nb dlg-close"
          id="lbc"
          type="button"
          onClick={onClose}
        >
          Close
        </button>
        <div id="lbb">
          <ScreenCard screenKey={screenKey} interactive={false} />
        </div>
      </div>
    </div>
  );
};

interface StopDetailsModalProps {
  open: boolean;
  stopIndex: number;
  totalStops: number;
  stopName: string;
  secIndex: number;
  onClose: () => void;
}

export const StopDetailsModal: React.FC<StopDetailsModalProps> = ({
  open,
  stopIndex,
  totalStops,
  stopName,
  secIndex,
  onClose,
}) => {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const stop = STOPS[secIndex] || STOPS[0];

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="dlg"
      id="dtl"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dlgb" role="dialog" aria-modal="true" aria-label="Stop details">
        <button
          ref={closeBtnRef}
          className="nb dlg-close"
          id="dtc"
          type="button"
          onClick={onClose}
        >
          Close
        </button>
        <div id="dtb" className="dlg-stack">
          <span className="meta">
            Stop {stopIndex + 1} of {totalStops} · {stopName}
          </span>
          <h3>{stop.headline}</h3>
          <p>{stop.summary}</p>
          <ul className="ul2">
            {stop.bullets.map((b) => (
              <li key={b}>
                <StatusIcon kind="check" />
                {b}
              </li>
            ))}
          </ul>
          <div>
            <StatusBadge kind="info" label={`Acts: ${stop.roles}`} />
          </div>
        </div>
      </div>
    </div>
  );
};



