import React, { useEffect, useRef } from 'react';
import { STOP_ORDER } from '../data/storyData';
import type { RoadWaypoint } from '../utils/zigzagPath';
import { buildZigzagSvgPath } from '../utils/zigzagPath';
import { StatusIcon } from './Icons';

interface ZigzagRoadLayerProps {
  waypoints: RoadWaypoint[];
  wrapWidth: number;
  wrapHeight: number;
  activeIndex: number;
  isCompact: boolean;
  progressPathRef: React.RefObject<SVGPathElement | null>;
  roadExtendRef: React.RefObject<SVGPathElement | null>;
  onSelectStop?: (index: number) => void;
}

export const ZigzagRoadLayer: React.FC<ZigzagRoadLayerProps> = ({
  waypoints,
  wrapWidth,
  wrapHeight,
  activeIndex,
  isCompact,
  progressPathRef,
  roadExtendRef,
  onSelectStop,
}) => {
  const pathD = buildZigzagSvgPath(waypoints, wrapHeight);
  const roadWidth =
    wrapWidth <= 420
      ? 28
      : wrapWidth <= 680
      ? 38
      : wrapWidth <= 860
      ? 74
      : wrapWidth >= 1140
      ? 124
      : 102;
  const curbPathRef = useRef<SVGPathElement | null>(null);

  useEffect(() => {
    const progressEl = progressPathRef.current;
    const roadEl = roadExtendRef.current;
    if (progressEl) {
      const len = progressEl.getTotalLength();
      progressEl.dataset.totalLen = String(len);
      progressEl.style.strokeDasharray = `${len}`;
    }
    if (roadEl) {
      const len = roadEl.getTotalLength();
      roadEl.dataset.totalLen = String(len);
      roadEl.style.strokeDasharray = `${len}`;
    }
    if (curbPathRef.current) {
      const len = curbPathRef.current.getTotalLength();
      curbPathRef.current.dataset.totalLen = String(len);
      curbPathRef.current.style.strokeDasharray = `${len}`;
    }
  }, [pathD, progressPathRef, roadExtendRef]);

  const feederBranches = !isCompact
    ? waypoints.filter((_, idx) => idx > 0 && (idx % 3 === 1 || idx === waypoints.length - 1))
    : [];

  return (
    <div className="zigzag-road-layer" aria-hidden="true">
      {wrapWidth > 0 && wrapHeight > 0 && pathD && (
        <svg
          className="zigzag-svg"
          width={wrapWidth}
          height={wrapHeight + 160}
          viewBox={`0 0 ${wrapWidth} ${wrapHeight + 160}`}
        >
          {/* Secondary Feeder Campus Lanes Joining the Main RouteBridge Corridor */}
          {feederBranches.map((wp, idx) => {
            const targetX = wp.side === 'right' ? 0 : wrapWidth;
            const branchPath = `M ${wp.x.toFixed(1)} ${wp.y.toFixed(1)} L ${targetX} ${(wp.y + 20).toFixed(1)}`;
            return (
              <g key={`feeder-${idx}`} opacity="0.82">
                <path
                  d={branchPath}
                  fill="none"
                  stroke="var(--border-strong)"
                  strokeWidth={44}
                  strokeLinecap="round"
                />
                <path
                  d={branchPath}
                  fill="none"
                  stroke="var(--map-road)"
                  strokeWidth={34}
                  strokeLinecap="round"
                />
                <path
                  d={branchPath}
                  fill="none"
                  stroke="var(--fg-muted)"
                  strokeWidth={1.5}
                  strokeDasharray="10 12"
                  strokeOpacity="0.52"
                />
              </g>
            );
          })}

          {/* Curb Apron Connectors Between Road Bays and Active Story Modules */}
          {waypoints.map((wp, i) => {
            if (i === 0) return null;
            const edgeX = wp.cardEdgeX;
            if (!Number.isFinite(edgeX)) return null;
            const apronOffset = Math.min(Math.abs(edgeX - wp.x), isCompact ? 34 : 180);
            if (apronOffset < 4) return null;
            const isActive = i === activeIndex;
            const isReached = i <= activeIndex;
            return (
              <g key={`apron-${i}`} opacity={isReached ? 1 : 0.45}>
                <line
                  x1={wp.x}
                  y1={wp.y}
                  x2={edgeX}
                  y2={wp.y}
                  stroke="var(--surface)"
                  strokeWidth={isCompact ? 14 : 28}
                  strokeLinecap="round"
                />
                <line
                  x1={wp.x}
                  y1={wp.y}
                  x2={edgeX}
                  y2={wp.y}
                  stroke={isActive ? 'var(--primary)' : 'var(--road)'}
                  strokeWidth={isCompact ? 8 : 18}
                  strokeLinecap="round"
                  strokeOpacity={isActive ? 0.78 : 0.85}
                />
              </g>
            );
          })}

          {/* Subtle Upcoming Route Corridor Preview Outline */}
          <path
            d={pathD}
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth={roadWidth + 4}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="8 12"
            strokeOpacity="0.34"
          />

          {/* Extending Main Roadway Shadow + Curb + Asphalt Surface */}
          <path
            d={pathD}
            fill="none"
            stroke="var(--map-shadow)"
            strokeWidth={roadWidth + 12}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.45"
            transform="translate(3, 5)"
          />

          <path
            d={pathD}
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth={roadWidth + 8}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.42"
          />

          <path
            ref={roadExtendRef}
            d={pathD}
            fill="none"
            stroke="var(--road)"
            strokeWidth={roadWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="zigzag-road-extend"
          />

          {/* Subtle Pedestrian Crosswalk Stripes Between Stops */}
          {waypoints.map((wp, i) => {
            if (i === 0) return null;
            const prev = waypoints[i - 1];
            const crossY = prev.cardBottom + Math.max(24, (wp.cardTop - prev.cardBottom) * 0.45);
            if (!Number.isFinite(crossY) || crossY <= wp.y - 24) {
              const cx = i === 1 ? wp.x : (prev.x + wp.x) * 0.5;
              const stripeW = isCompact ? 3 : 5;
              const stripeH = isCompact ? 10 : 14;
              const count = isCompact ? 3 : 5;
              const startX = cx - ((count - 1) * (stripeW * 2)) / 2;
              return (
                <g key={`xwalk-${i}`} fill="var(--fg-muted)" fillOpacity="0.28">
                  {Array.from({ length: count }).map((_, si) => (
                    <rect
                      key={si}
                      x={startX + si * (stripeW * 2)}
                      y={crossY - stripeH / 2}
                      width={stripeW}
                      height={stripeH}
                      rx="1"
                    />
                  ))}
                </g>
              );
            }
            return null;
          })}

          {/* Dashed Lane Centerline */}
          <path
            d={pathD}
            fill="none"
            stroke="var(--fg-muted)"
            strokeWidth={isCompact ? 1.5 : 2.5}
            strokeDasharray={isCompact ? '8 8' : '14 14'}
            strokeLinecap="round"
            strokeOpacity="0.45"
          />

          {/* Subtle Pull-Out Stop Bays & Origin Bay (No Cluttered Overlapping Circles/Squares) */}
          {waypoints.map((wp, i) => {
            if (i === 0) {
              const padRx = isCompact ? 34 : 118;
              const padRy = isCompact ? 22 : 52;
              return (
                <ellipse
                  key="hero-departure-bay"
                  cx={wp.x}
                  cy={wp.y + (isCompact ? 6 : 22)}
                  rx={padRx}
                  ry={padRy}
                  fill="var(--map-road)"
                  stroke="var(--border-strong)"
                  strokeWidth={1.5}
                />
              );
            }

            const bayW = isCompact ? roadWidth + 8 : roadWidth + 16;
            const bayH = isCompact ? 32 : 48;
            return (
              <rect
                key={`bay-pad-${i}`}
                x={wp.x - bayW / 2}
                y={wp.y - bayH / 2}
                width={bayW}
                height={bayH}
                rx={isCompact ? 16 : 24}
                fill="var(--map-road)"
                stroke="var(--border)"
                strokeWidth={1}
                opacity="0.85"
              />
            );
          })}

          {/* Active RouteBridge Yellow Trace Extending With Scroll Progress */}
          <path
            ref={progressPathRef}
            d={pathD}
            fill="none"
            stroke="var(--primary)"
            strokeWidth={isCompact ? 3 : 5}
            strokeLinecap="round"
            strokeOpacity="0.95"
            className="zigzag-progress-path"
          />
        </svg>
      )}

      <div className="zigzag-bays">
        {waypoints.map((wp, i) => {
          if (i === 0) return null;
          const stop = STOP_ORDER[i];
          const isCur = i === activeIndex;
          const isDone = i < activeIndex;
          const baySideClass = wp.side === 'right' ? 'bay-right-card' : 'bay-left-card';
          return (
            <button
              key={stop.name + i}
              type="button"
              className={`bay-node ${baySideClass}${isCur ? ' cur' : ''}${isDone ? ' done' : ''}`}
              style={{
                left: `${wp.x}px`,
                top: `${wp.y}px`,
              }}
              aria-label={`Jump to stop ${i + 1}: ${stop.name}`}
              onClick={() => onSelectStop?.(i)}
            >
              <span className="sgn">
                <StatusIcon kind={stop.icon} />
              </span>
              {!isCompact && (
                <span className="bay-sign">
                  {i + 1} · {stop.name}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};



