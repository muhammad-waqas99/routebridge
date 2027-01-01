export interface CardAnchorMetric {
  top: number;
  height: number;
  left: number;
  width: number;
  side: 'left' | 'right' | 'center';
}

export interface RoadWaypoint {
  x: number;
  y: number;
  cardCenterY: number;
  cardTop: number;
  cardBottom: number;
  cardEdgeX: number;
  side: 'left' | 'right' | 'center';
}

export interface RoadSample {
  x: number;
  y: number;
  heading: number;
  parked: boolean;
  activeIndex: number;
  routeProgress: number;
}

export interface IntroVanPose {
  x: number;
  y: number;
  scale: number;
  introProgress: number;
  easedIntro: number;
}

function getTransitionBounds(prev: RoadWaypoint, curr: RoadWaypoint) {
  const span = Math.max(1, curr.y - prev.y);
  const interCardGap = Math.max(0, curr.cardTop - prev.cardBottom);
  const pad = interCardGap >= 96 ? 20 : Math.max(6, interCardGap * 0.16);
  const rawTop = Math.max(prev.y + 8, prev.cardBottom + pad);
  const rawBot = Math.min(curr.y - 8, curr.cardTop - pad);

  if (rawBot > rawTop + 18) {
    return { gapTop: rawTop, gapBot: rawBot, span };
  }

  const mid = (prev.cardBottom + curr.cardTop) * 0.5;
  const clampedMid = Math.max(prev.y + 12, Math.min(curr.y - 12, mid));
  const halfCurve = Math.max(10, Math.min(28, span * 0.2));
  return {
    gapTop: Math.max(prev.y + 6, clampedMid - halfCurve),
    gapBot: Math.min(curr.y - 6, clampedMid + halfCurve),
    span,
  };
}

export function buildZigzagWaypoints(
  cards: CardAnchorMetric[],
  wrapWidth: number,
  isCompact: boolean
): RoadWaypoint[] {
  if (cards.length === 0) return [];

  if (isCompact) {
    const minMargin = wrapWidth <= 350 ? 34 : 40;
    const minCardGap = wrapWidth <= 350 ? 34 : 38;
    return cards.map((card, i) => {
      const cy = card.top + card.height / 2;
      if (i === 0) {
        const cardEdgeX = card.left + card.width;
        const rightCorridor = Math.max(0, wrapWidth - cardEdgeX);
        if (rightCorridor >= 72) {
          const rightCorridorMid = cardEdgeX + rightCorridor * 0.5;
          const minSafe = Math.min(wrapWidth - minMargin, cardEdgeX + minCardGap);
          const x = Math.max(minSafe, Math.min(wrapWidth - minMargin, rightCorridorMid));
          return {
            x,
            y: cy,
            cardCenterY: cy,
            cardTop: card.top,
            cardBottom: card.top + card.height,
            cardEdgeX,
            side: 'left',
          };
        }

        const heroVisualY = Math.max(88, card.top - (wrapWidth <= 480 ? 86 : 96));
        return {
          x: Math.max(minMargin, wrapWidth - minMargin),
          y: heroVisualY,
          cardCenterY: cy,
          cardTop: card.top,
          cardBottom: card.top + card.height,
          cardEdgeX,
          side: 'center',
        };
      }
      if (card.side === 'right') {
        const cardEdgeX = card.left;
        const leftCorridorMid = cardEdgeX * 0.5;
        const maxSafe = Math.max(minMargin, cardEdgeX - minCardGap);
        const x = Math.max(minMargin, Math.min(maxSafe, leftCorridorMid));
        return {
          x,
          y: cy,
          cardCenterY: cy,
          cardTop: card.top,
          cardBottom: card.top + card.height,
          cardEdgeX,
          side: card.side,
        };
      }

      const cardEdgeX = card.left + card.width;
      const rightCorridorMid = cardEdgeX + Math.max(0, wrapWidth - cardEdgeX) * 0.5;
      const minSafe = Math.min(wrapWidth - minMargin, cardEdgeX + minCardGap);
      const x = Math.max(minSafe, Math.min(wrapWidth - minMargin, rightCorridorMid));
      return {
        x,
        y: cy,
        cardCenterY: cy,
        cardTop: card.top,
        cardBottom: card.top + card.height,
        cardEdgeX,
        side: card.side,
      };
    });
  }

  return cards.map((card, i) => {
    const cy = card.top + card.height / 2;
    if (i === 0) {
      const heroVanX = wrapWidth >= 960 ? wrapWidth * 0.67 : wrapWidth * 0.64;
      const heroVanY = card.top + card.height * 0.5;
      return {
        x: heroVanX,
        y: heroVanY,
        cardCenterY: cy,
        cardTop: card.top,
        cardBottom: card.top + card.height,
        cardEdgeX: card.left + card.width,
        side: 'center',
      };
    }

    let x: number;
    let cardEdgeX: number;
    const minEdgeClear = wrapWidth >= 1140 ? Math.min(180, wrapWidth * 0.16) : Math.min(132, wrapWidth * 0.14);

    if (card.side === 'left') {
      cardEdgeX = card.left + card.width;
      const openRight = Math.max(0, wrapWidth - cardEdgeX);
      const offset =
        wrapWidth >= 1140
          ? Math.min(265, Math.max(175, openRight * 0.44))
          : Math.min(185, Math.max(115, openRight * 0.48));
      x = Math.min(wrapWidth - minEdgeClear, cardEdgeX + offset);
    } else if (card.side === 'right') {
      cardEdgeX = card.left;
      const openLeft = Math.max(0, cardEdgeX);
      const offset =
        wrapWidth >= 1140
          ? Math.min(265, Math.max(175, openLeft * 0.44))
          : Math.min(185, Math.max(115, openLeft * 0.48));
      x = Math.max(minEdgeClear, cardEdgeX - offset);
    } else {
      cardEdgeX = card.left + card.width;
      const openRight = Math.max(0, wrapWidth - cardEdgeX);
      const offset = Math.min(195, Math.max(115, openRight * 0.48));
      x = Math.min(wrapWidth - minEdgeClear, Math.max(wrapWidth * 0.72, cardEdgeX + offset));
    }

    const minX = minEdgeClear;
    const maxX = Math.max(minX, wrapWidth - minEdgeClear);
    x = Math.max(minX, Math.min(maxX, x));

    return {
      x,
      y: cy,
      cardCenterY: cy,
      cardTop: card.top,
      cardBottom: card.top + card.height,
      cardEdgeX,
      side: card.side,
    };
  });
}

export function computeHeroVanScale(
  focusY: number,
  heroWaypointY: number,
  nextWaypointY: number,
  desktopTargetScale = 0.38,
  compactTargetScale = 0.21,
  isCompact = false
): number {
  const targetScale = isCompact ? compactTargetScale : desktopTargetScale;
  if (focusY <= heroWaypointY) return 1;
  const span = Math.max(120, nextWaypointY - heroWaypointY);
  const raw = Math.min(1, Math.max(0, (focusY - heroWaypointY) / (span * 0.72)));
  if (raw >= 1) return targetScale;
  const eased = raw * raw * (3 - 2 * raw);
  return 1 - eased * (1 - targetScale);
}

export function computeIntroVanPose(
  rawScrollY: number,
  introSpan: number,
  centerX: number,
  centerY: number,
  routeStartX: number,
  routeStartY: number,
  heroStopScale: number
): IntroVanPose {
  const span = Math.max(80, introSpan);
  const introProgress = Math.min(1, Math.max(0, rawScrollY / span));
  const easedIntro = introProgress * introProgress * (3 - 2 * introProgress);
  return {
    x: centerX + (routeStartX - centerX) * easedIntro,
    y: centerY + (routeStartY - centerY) * easedIntro,
    scale: 1 + (heroStopScale - 1) * easedIntro,
    introProgress,
    easedIntro,
  };
}

export function buildZigzagSvgPath(waypoints: RoadWaypoint[], wrapHeight: number | null = 0): string {
  if (waypoints.length === 0) return '';
  if (waypoints.length === 1) return `M ${waypoints[0].x.toFixed(1)} ${waypoints[0].y.toFixed(1)}`;

  const first = waypoints[0];
  const last = waypoints[waypoints.length - 1];
  const bottomExitY = Math.max(last.y + 220, (wrapHeight ?? 0) + 100);

  const parts: string[] = [`M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`];

  for (let i = 1; i < waypoints.length; i++) {
    const prev = waypoints[i - 1];
    const curr = waypoints[i];
    const { gapTop, gapBot } = getTransitionBounds(prev, curr);
    const cpOffset = Math.max(18, (gapBot - gapTop) * 0.52);

    parts.push(`L ${prev.x.toFixed(1)} ${gapTop.toFixed(1)}`);
    parts.push(
      `C ${prev.x.toFixed(1)} ${(gapTop + cpOffset).toFixed(1)}, ${curr.x.toFixed(1)} ${(gapBot - cpOffset).toFixed(1)}, ${curr.x.toFixed(1)} ${gapBot.toFixed(1)}`
    );
    parts.push(`L ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`);
  }

  if (wrapHeight !== null) parts.push(`L ${last.x.toFixed(1)} ${bottomExitY.toFixed(1)}`);
  return parts.join(' ');
}

function cubicPoint(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function cubicTangent(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const u = 1 - t;
  return 3 * u * u * (p1 - p0) + 6 * u * t * (p2 - p1) + 3 * t * t * (p3 - p2);
}

function estimateSegmentLength(prev: RoadWaypoint, curr: RoadWaypoint): {
  straightTopLen: number;
  curveLen: number;
  straightBotLen: number;
  totalLen: number;
} {
  const { gapTop, gapBot } = getTransitionBounds(prev, curr);
  const straightTopLen = Math.max(0, gapTop - prev.y);
  const straightBotLen = Math.max(0, curr.y - gapBot);
  const cpOffset = Math.max(18, (gapBot - gapTop) * 0.52);
  let curveLen = 0;
  let lx = prev.x;
  let ly = gapTop;
  const steps = 10;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const nx = cubicPoint(prev.x, prev.x, curr.x, curr.x, t);
    const ny = cubicPoint(gapTop, gapTop + cpOffset, gapBot - cpOffset, gapBot, t);
    curveLen += Math.hypot(nx - lx, ny - ly);
    lx = nx;
    ly = ny;
  }
  return {
    straightTopLen,
    curveLen,
    straightBotLen,
    totalLen: straightTopLen + curveLen + straightBotLen,
  };
}

const segmentCache = new WeakMap<RoadWaypoint[], ReturnType<typeof estimateSegmentLength>[]>()

function measureSegments(waypoints: RoadWaypoint[]) {
  const cached = segmentCache.get(waypoints)
  if (cached) return cached
  const segments = waypoints.slice(1).map((point,index) => estimateSegmentLength(waypoints[index],point))
  segmentCache.set(waypoints,segments)
  return segments
}

export function computeRouteTailRatio(waypoints: RoadWaypoint[], wrapHeight = 0): number {
  if (waypoints.length < 2) return 1;
  const routeLen = measureSegments(waypoints).reduce((total, segment) => total + segment.totalLen, 0)
  const last = waypoints[waypoints.length - 1];
  const bottomExitY = Math.max(last.y + 220, wrapHeight + 100);
  const tailLen = Math.max(0, bottomExitY - last.y);
  const total = routeLen + tailLen;
  return total > 0 ? routeLen / total : 1;
}

export function sampleZigzagMotion(waypoints: RoadWaypoint[], focusY: number): RoadSample {
  const n = waypoints.length;
  if (n === 0) {
    return { x: 0, y: 0, heading: 0, parked: true, activeIndex: 0, routeProgress: 0 };
  }
  if (n === 1 || focusY <= waypoints[0].y) {
    return {
      x: waypoints[0].x,
      y: waypoints[0].y,
      heading: 0,
      parked: true,
      activeIndex: 0,
      routeProgress: 0,
    };
  }
  const lastIdx = n - 1;
  if (focusY >= waypoints[lastIdx].y) {
    return {
      x: waypoints[lastIdx].x,
      y: waypoints[lastIdx].y,
      heading: 0,
      parked: true,
      activeIndex: lastIdx,
      routeProgress: 1,
    };
  }

  const segs = measureSegments(waypoints)
  const totalRouteLen = Math.max(
    1,
    segs.reduce((acc, s) => acc + s.totalLen, 0)
  );
  let cumLen = 0;

  for (let i = 1; i < n; i++) {
    const prev = waypoints[i - 1];
    const curr = waypoints[i];
    const seg = segs[i - 1];
    if (focusY <= curr.y) {
      const { gapTop, gapBot, span } = getTransitionBounds(prev, curr);
      const rawFrac = (focusY - prev.y) / span;
      const dwellPad = Math.min(span * 0.075, 18);
      const dwellStart = prev.y + dwellPad;
      const dwellEnd = curr.y - dwellPad;
      const activeIndex = rawFrac < 0.5 ? i - 1 : i;

      if (focusY <= dwellStart) {
        return {
          x: prev.x,
          y: prev.y,
          heading: 0,
          parked: true,
          activeIndex: i - 1,
          routeProgress: cumLen / totalRouteLen,
        };
      }
      if (focusY >= dwellEnd) {
        return {
          x: curr.x,
          y: curr.y,
          heading: 0,
          parked: true,
          activeIndex: i,
          routeProgress: (cumLen + seg.totalLen) / totalRouteLen,
        };
      }

      const driveFrac = Math.min(1, Math.max(0, (focusY - dwellStart) / Math.max(1, dwellEnd - dwellStart)));
      const pathY = prev.y + driveFrac * span;

      if (pathY <= gapTop) {
        const lenAlong = Math.max(0, pathY - prev.y);
        return {
          x: prev.x,
          y: pathY,
          heading: 0,
          parked: false,
          activeIndex,
          routeProgress: (cumLen + lenAlong) / totalRouteLen,
        };
      }

      if (pathY >= gapBot) {
        const lenAlong = seg.straightTopLen + seg.curveLen + Math.max(0, pathY - gapBot);
        return {
          x: curr.x,
          y: pathY,
          heading: 0,
          parked: false,
          activeIndex,
          routeProgress: (cumLen + lenAlong) / totalRouteLen,
        };
      }

      const t = Math.min(1, Math.max(0, (pathY - gapTop) / Math.max(1, gapBot - gapTop)));
      const cpOffset = Math.max(18, (gapBot - gapTop) * 0.52);

      const x = cubicPoint(prev.x, prev.x, curr.x, curr.x, t);
      const y = cubicPoint(gapTop, gapTop + cpOffset, gapBot - cpOffset, gapBot, t);
      const dx = cubicTangent(prev.x, prev.x, curr.x, curr.x, t);
      const dy = cubicTangent(gapTop, gapTop + cpOffset, gapBot - cpOffset, gapBot, t);
      const heading = Math.abs(dx) + Math.abs(dy) > 0.001 ? Math.atan2(dx, Math.max(1e-3, dy)) : 0;
      const lenAlong = seg.straightTopLen + seg.curveLen * t;

      return {
        x,
        y,
        heading,
        parked: false,
        activeIndex,
        routeProgress: (cumLen + lenAlong) / totalRouteLen,
      };
    }
    cumLen += seg.totalLen;
  }

  return {
    x: waypoints[lastIdx].x,
    y: waypoints[lastIdx].y,
    heading: 0,
    parked: true,
    activeIndex: lastIdx,
    routeProgress: 1,
  };
}



