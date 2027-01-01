"use client";
/* eslint-disable react-hooks/refs */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ThemeControl } from '@/components/layout/theme-control';
import {
  BOUNDARY_ITEMS,
  FALLBACK_RANKING,
  IMPACT_ITEMS,
  PROBLEMS,
  ROLES_LIST,
  ROUTES_DEMO,
  SCREENS,
  STOP_ORDER,
  TRUST_ITEMS,
} from './data/storyData';
import { BrandMark, CityMapBackdrop, StatusBadge, StatusIcon } from './components/Icons';
import { ScreenCard } from './components/ScreenCard';
import {
  ApprovalPanel,
  ManifestPanel,
  ParentPanel,
  RequestPanel,
  TimelinePanel,
  type DemoRequestState,
} from './components/InteractivePanels';
import { LightboxModal, StopDetailsModal } from './components/Modals';
import { ZigzagRoadLayer } from './components/ZigzagRoadLayer';
import { ArrowDown, Pause, Play, RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import type { RealisticVanController } from './three/createRealisticVan';
import {
  buildZigzagWaypoints,
  computeHeroVanScale,
  computeIntroVanPose,
  sampleZigzagMotion,
  type CardAnchorMetric,
  type RoadWaypoint,
} from './utils/zigzagPath';

const INITIAL_DEMO_STATE: DemoRequestState = {
  pick: 'Stop 2',
  why: 'Delay on route',
  sent: false,
  dec: 'pending',
};

function offsetTopRelativeTo(el: HTMLElement, ancestor: HTMLElement | null): number {
  let y = 0;
  let cur: HTMLElement | null = el;
  while (cur && cur !== ancestor) {
    y += cur.offsetTop;
    cur = cur.offsetParent as HTMLElement | null;
  }
  return y;
}

export default function App() {
  const [paused, setPaused] = useState(false);
  const [activeStopIndex, setActiveStopIndex] = useState(0);
  const [demoState, setDemoState] = useState<DemoRequestState>(INITIAL_DEMO_STATE);
  const [selectedRoleIndex, setSelectedRoleIndex] = useState(0);
  const [lightboxScreen, setLightboxScreen] = useState<keyof typeof SCREENS | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [vanFallback, setVanFallback] = useState(false);
  const [closeView, setCloseView] = useState(false);
  const [rotate, setRotate] = useState(true);
  const [view, setView] = useState(0);
  const [vanReady, setVanReady] = useState(false);

  const [roadLayout, setRoadLayout] = useState<{
    waypoints: RoadWaypoint[];
    wrapWidth: number;
    wrapHeight: number;
    isCompact: boolean;
  }>({
    waypoints: [],
    wrapWidth: 0,
    wrapHeight: 0,
    isCompact: false,
  });

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const showcaseRef = useRef<HTMLDivElement | null>(null);
  const heroCopyRef = useRef<HTMLDivElement | null>(null);
  const vancRef = useRef<HTMLDivElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const traceRef = useRef<Array<SVGSVGElement | null>>([]);
  const journeyRef = useRef<{
    from: number;
    to: number;
    elapsed: number;
    previous: number;
    duration: number;
    focus: () => void;
  } | null>(null);
  const stageMetrics = useRef({ top: 0, left: 0, width: 0, height: 0 });
  const anchorRefs = useRef<(HTMLElement | null)[]>([]);
  const vanCtrlRef = useRef<RealisticVanController | null>(null);

  // Mutable animation state inside refs to avoid 60Hz React re-renders
  const waypointsRef = useRef<RoadWaypoint[]>([]);
  const wakeRef = useRef<(() => void) | null>(null);
  const pausedRef = useRef(false);
  const activeStopRef = useRef(0);
  const doorOpenRef = useRef(false);
  const introReadyRef = useRef(false);
  const vanPosRef = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    heading: 0,
    smoothScrollY: 0,
    init: false,
  });

  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  // Sync theme attribute and traffic pause state on <html>
  useEffect(() => {
    pausedRef.current = paused;
    document.documentElement.setAttribute('data-traffic', paused ? 'paused' : 'active');
  }, [paused]);

  // Open sliding passenger door automatically at Boarding stop (#9) or when approved near boarding
  useEffect(() => {
    doorOpenRef.current =
      activeStopIndex === 9 || (activeStopIndex === 8 && demoState.dec === 'approved');
  }, [activeStopIndex, demoState.dec]);

  // Compute section metrics and route waypoints
  const recomputeLayout = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const isCompact = window.innerWidth <= 639;
    const wrapWidth = wrap.clientWidth;
    const wrapHeight = wrap.scrollHeight;
    const bounds = wrap.getBoundingClientRect();
    stageMetrics.current = {
      top: bounds.top + window.scrollY,
      left: bounds.left,
      width: vancRef.current?.offsetWidth ?? 0,
      height: vancRef.current?.offsetHeight ?? 0,
    };
    const metrics: CardAnchorMetric[] = STOP_ORDER.map((stop, idx) => {
      const targetEl = idx === 0 && heroCopyRef.current ? heroCopyRef.current : anchorRefs.current[idx];
      if (!targetEl) {
        return { top: idx * 300, height: 220, left: 0, width: 480, side: 'center' };
      }
      const top = offsetTopRelativeTo(targetEl, wrap);
      const side: 'left' | 'right' | 'center' =
        stop.id === 'hero' || stop.id === 'c-cta'
          ? 'center'
          : idx % 2 === 1
          ? 'left'
          : 'right';

      return {
        top,
        height: targetEl.offsetHeight,
        left: targetEl.offsetLeft,
        width: targetEl.offsetWidth,
        side,
      };
    });

    const waypoints = buildZigzagWaypoints(metrics, wrapWidth, isCompact);
    waypointsRef.current = waypoints;

    if (!vanPosRef.current.init && waypoints.length > 0) {
      const wrapRect = wrap.getBoundingClientRect();
      const centerX = window.innerWidth * 0.5 - wrapRect.left;
      const centerY = window.innerHeight * 0.52 - wrapRect.top;
      vanPosRef.current.x = window.scrollY <= 12 ? centerX : waypoints[0].x;
      vanPosRef.current.y = window.scrollY <= 12 ? centerY : waypoints[0].y;
      vanPosRef.current.smoothScrollY = window.scrollY;
      vanPosRef.current.init = true;
    }

    setRoadLayout({ waypoints, wrapWidth, wrapHeight, isCompact });
  }, []);

  // Mount realistic Three.js van once
  useEffect(() => {
    const host = vancRef.current;
    if (!host) return;
    let ctrl: RealisticVanController | null = null;
    let cancelled = false;
    import('./three/createRealisticVan').then(({ mountRealisticVan }) => {
      if (cancelled) return;
      ctrl = mountRealisticVan(host, reducedMotion, () => setVanReady(true));
      vanCtrlRef.current = ctrl;
      wakeRef.current?.();
      if (!ctrl) setVanFallback(true);
    }).catch(() => {
      if (!cancelled) setVanFallback(true);
    });
    return () => {
      cancelled = true;
      ctrl?.dispose();
      vanCtrlRef.current = null;
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (vancRef.current) vancRef.current.dataset.angle = String(-.94 + view * Math.PI / 4);
  }, [view]);

  useEffect(() => {
    wakeRef.current?.();
  }, [paused, activeStopIndex, demoState.dec, closeView, view, vanReady, rotate]);

  // IntersectionObserver for smooth 3D section reveal
  useEffect(() => {
    const els = anchorRefs.current.filter(
      (el): el is HTMLElement => Boolean(el && el.classList.contains('rv'))
    );
    const show = (el: HTMLElement) => {
      el.dataset.in = '1';
    };

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              show(entry.target as HTMLElement);
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.01, rootMargin: '260px 0px' }
      );
      els.forEach((el) => io.observe(el));
      const fallbackTimer = window.setTimeout(() => els.forEach(show), 800);
      return () => {
        io.disconnect();
        clearTimeout(fallbackTimer);
      };
    }
    els.forEach(show);
  }, []);

  useEffect(() => {
    const scene = showcaseRef.current;
    const introLayers = scene?.querySelectorAll<HTMLElement>('#intro-brand,.station-title,.station-controls');
    const hero = heroCopyRef.current;
    const controls = scene?.querySelectorAll<HTMLElement>('nav.topbar,#dots,#hud');
    const navigation = scene?.querySelectorAll<HTMLElement>('.showcase-app-actions,.city-traffic,#vfb');
    controls?.forEach(control => { control.inert = true; });
    const backdrop = scene?.querySelector<HTMLElement>('#bg');
    const road = scene?.querySelector<HTMLElement>('.zigzag-road-layer');
    let lastIntro = -1;
    introReadyRef.current = false;
    if (hero) hero.inert = true;
    if (road) road.inert = true;
    document.documentElement.dataset.introReady = '0';
    let rafId = 0;
    let lastMs = performance.now();
    let lastScrollY = -1;
    let scrollRange = 1;
    let updateRoute = true;
    let settleAt = 0;
    let resizePending = false;

    const wake = () => {
      updateRoute = true;
      if (!rafId && !document.hidden) rafId = requestAnimationFrame(renderFrame);
    };
    const refresh = () => {
      resizePending = true;
      wake();
    };
    const renderFrame = (now: number) => {
      rafId = 0;
      if (document.hidden) return;
      if (resizePending) {
        resizePending = false;
        recomputeLayout();
        scrollRange = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      }
      const journey = journeyRef.current;
      if (journey) {
        journey.elapsed += Math.max(0, Math.min(40, now - journey.previous));
        journey.previous = now;
        const progress = Math.min(1, journey.elapsed / journey.duration);
        const ease = progress * progress * (3 - 2 * progress);
        window.scrollTo({ top: journey.from + (journey.to - journey.from) * ease, behavior: 'instant' });
        if (progress === 1) {
          journeyRef.current = null;
          journey.focus();
        }
      }
      const y = window.scrollY;
      if (y !== lastScrollY) {
        lastScrollY = y;
        settleAt = now + 100;
        updateRoute = true;
        if (barRef.current) barRef.current.style.transform = `scaleX(${Math.min(1, y / scrollRange)})`;
      }
      if (updateRoute) {
        updateRoute = false;
        stepLoop(now, y);
      }
      const moving = vanCtrlRef.current?.render(now);
      if ((moving || journeyRef.current || now < settleAt || updateRoute) && !rafId) rafId = requestAnimationFrame(renderFrame);
    };
    const stepLoop = (now: number, scrollY: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
      lastMs = now;

      const wps = waypointsRef.current;
      const wrap = wrapRef.current;
      const vanc = vancRef.current;
      if (!wps.length || !wrap || !vanc) return;

      const angle = vanc.dataset.angle ?? '';
      const closeView = vanc.dataset.close === 'true';
      if (document.hidden) return;
      const { top: wrapTop, left: wrapLeft, width: vw, height: vh } = stageMetrics.current;
      const centerX = window.innerWidth * .5 - wrapLeft;
      const centerY = window.innerHeight * .52 + scrollY - wrapTop;
      const vp = vanPosRef.current;
      if (!pausedRef.current) vp.smoothScrollY = scrollY;
      const activeScrollY = Math.max(0, vp.smoothScrollY);
      const introSpan = Math.max(240, wps[0].y + wrapTop - window.innerHeight * .52);
      const vwWin = window.innerWidth;
      const isCompact = vwWin <= 639;
      const isTiny = vwWin <= 480;
      const isLargeDesktop = vwWin >= 1360;
      const isDesktop = vwWin > 960;
      const heroStopScale = isTiny
        ? 0.22
        : isCompact
        ? 0.24
        : isLargeDesktop
        ? 0.54
        : isDesktop
        ? 0.46
        : 0.34;
      const desktopTargetScale = isLargeDesktop ? 0.44 : isDesktop ? 0.38 : 0.26;
      const compactTargetScale = isTiny ? 0.19 : 0.2;

      const introPose = computeIntroVanPose(
        activeScrollY,
        introSpan,
        centerX,
        centerY,
        wps[0].x,
        centerY,
        heroStopScale
      );

      const intro = introPose.introProgress;
      if (lastIntro !== intro) {
        lastIntro = intro;
        const fade = Math.max(0, 1 - intro * 3);
        const reveal = Math.min(1, Math.max(0, (intro - .4) * 2.6));
        if (backdrop) backdrop.style.opacity = String(Math.max(.005, introPose.easedIntro));
        if (road) road.style.opacity = String(Math.max(.005, Math.min(1, (intro - .18) * 2)));
        if (barRef.current) barRef.current.style.opacity = String(reveal);
        introLayers?.forEach(layer => { layer.style.opacity = String(fade); });
        if (hero) {
          hero.style.opacity = String(Math.max(.005, reveal));
          hero.style.transform = `translate3d(0,${(1 - reveal) * 26}px,0)`;
        }
        const readyNow = intro > .36;
        if (readyNow !== introReadyRef.current) {
          introReadyRef.current = readyNow;
          document.documentElement.dataset.introReady = readyNow ? '1' : '0';
          controls?.forEach(control => { control.inert = !readyNow; });
          navigation?.forEach(layer => layer.toggleAttribute('data-on-road', readyNow));
          introLayers?.forEach(layer => { layer.inert = readyNow; });
          if (hero) hero.inert = !readyNow;
          if (road) road.inert = !readyNow;
        }
      }

      const focusY = Math.max(wps[0].y, activeScrollY + window.innerHeight * .52 - wrapTop);
      const sample = sampleZigzagMotion(wps, focusY);
      const routeHandoff = Math.min(1, Math.max(0, (introPose.introProgress - .78) / .22));
      const targetX = introPose.x + (sample.x - introPose.x) * routeHandoff;
      const targetY = activeScrollY < introSpan ? introPose.y : sample.y;
      const targetHeading = sample.heading * routeHandoff;

      if (!pausedRef.current) {
        const headDamp = reducedMotion ? 1 : 1 - Math.exp(-12 * dt);
        const prevX = vp.x;
        const prevY = vp.y;
        vp.x = targetX;
        vp.y = targetY;
        vp.vx = (vp.x - prevX) / dt;
        vp.vy = (vp.y - prevY) / dt;
        vp.heading += (targetHeading - vp.heading) * headDamp;
        if (vp.vx || vp.vy || Math.abs(targetHeading - vp.heading) > .002) updateRoute = true;
      } else {
        vp.vx = 0;
        vp.vy = 0;
      }

      const routeScale = computeHeroVanScale(
        focusY,
        wps[0].y,
        wps[1]?.y ?? wps[0].y + 620,
        desktopTargetScale,
        compactTargetScale,
        isCompact
      );
      const routeScaleTarget =
        heroStopScale +
        ((1 - routeScale) / (1 - (isCompact ? compactTargetScale : desktopTargetScale))) *
          ((isCompact ? compactTargetScale : desktopTargetScale) - heroStopScale);
      const finalScale = introPose.scale + (routeScaleTarget - introPose.scale) * routeHandoff;

      vanc.style.transform = `translate3d(${(vp.x + wrapLeft - vw / 2).toFixed(1)}px, ${(vp.y + wrapTop - scrollY - vh / 2).toFixed(1)}px, 0) scale(${finalScale.toFixed(4)})`;
      for (let index = 0; index < wps.length - 1; index++) {
        const trace = traceRef.current[index];
        if (!trace) continue;
        const span = wps[index + 1].y - wps[index].y;
        const remaining = Math.max(0, Math.min(span, wps[index + 1].y - sample.y));
        const clip = remaining.toFixed(1);
        if (trace.dataset.remaining !== clip) {
          trace.dataset.remaining = clip;
          trace.style.clipPath = `inset(0 0 ${clip}px 0)`;
        }
      }

      // Find closest stop to current van position
      let bestIdx = 0;
      if (introPose.introProgress >= 0.92) {
        let bestDist = Infinity;
        for (let i = 0; i < wps.length; i++) {
          const d = Math.hypot(wps[i].x - vp.x, wps[i].y - vp.y);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
      }
      if (bestIdx !== activeStopRef.current) {
        activeStopRef.current = bestIdx;
        React.startTransition(() => setActiveStopIndex(bestIdx));
      }

      // Drive 3D van wheels, steering, suspension, door & 360° opening turntable -> route transition
      const speedMag = Math.hypot(vp.vx, vp.vy) * (vp.vy >= -2 ? 1 : -1);
      vanCtrlRef.current?.updateState({
        viewAngle: Number(angle),
        rotate: vanc.dataset.rotate === "true",
        closeView,
        velocity: reducedMotion || activeScrollY === 0 || Math.abs(speedMag) < .1 ? 0 : speedMag,
        heading: vp.heading,
        parked: activeScrollY === 0 || ((introPose.introProgress < 1 || sample.parked) && Math.abs(speedMag) < 65),
        cardSide: wps[bestIdx]?.side || 'center',
        doorOpen: doorOpenRef.current,
        introProgress: introPose.introProgress,
      });

      // Subtle parallax on 2D campus map backdrop
      if (backdrop && !reducedMotion) {
        backdrop.style.transform = `translate3d(0, ${-((activeScrollY * 0.12) % 720)}px, 0)`;
      }
    };

    wakeRef.current = wake;
    const ro = new ResizeObserver(refresh);
    if (wrapRef.current) ro.observe(wrapRef.current);
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', refresh);
    document.addEventListener('visibilitychange', wake);
    const fonts = document.fonts;
    fonts.addEventListener('loadingdone', refresh);
    refresh();

    return () => {
      wakeRef.current = null;
      fonts.removeEventListener('loadingdone', refresh);
      document.removeEventListener('visibilitychange', wake);
      cancelAnimationFrame(rafId);
      delete document.documentElement.dataset.introReady;
      delete document.documentElement.dataset.traffic;
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', refresh);
      ro.disconnect();
    };
  }, [recomputeLayout, reducedMotion]);

  // Pointer-reactive 3D hover tilt
  const handleCardPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reducedMotion || window.innerWidth < 860) return;
    const card = e.currentTarget;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--hy', `${(((e.clientX - r.left) / r.width - 0.5) * 8).toFixed(2)}deg`);
    card.style.setProperty('--hx', `${(-((e.clientY - r.top) / r.height - 0.5) * 6).toFixed(2)}deg`);
  };

  const handleCardPointerLeave = (e: React.PointerEvent<HTMLElement>) => {
    const card = e.currentTarget;
    card.style.setProperty('--hy', '0deg');
    card.style.setProperty('--hx', '0deg');
  };

  useEffect(() => {
    const cancel = () => {
      journeyRef.current = null;
    };
    const inputs = ['touchstart', 'pointerdown', 'wheel', 'keydown'];
    inputs.forEach(input => window.addEventListener(input, cancel, { passive: true }));
    return () => {
      cancel();
      inputs.forEach(input => window.removeEventListener(input, cancel));
    };
  }, []);

  const travelTo = useCallback((top: number, focusTarget?: HTMLElement) => {
    const focus = () => {
      if (focusTarget) requestAnimationFrame(() => {
        if (focusTarget.isConnected) focusTarget.focus({ preventScroll: true });
      });
    };
    journeyRef.current = null;
    const from = window.scrollY;
    const distance = Math.abs(from - top);
    if (reducedMotion || distance < 4) {
      window.scrollTo({ top, behavior: 'instant' });
      wakeRef.current?.();
      focus();
      return;
    }
    journeyRef.current = {
      from,
      to: top,
      previous: performance.now(),
      elapsed: 0,
      duration: Math.min(1650, 800 + distance),
      focus,
    };
    wakeRef.current?.();
  }, [reducedMotion]);

  const handleReset = () => {
    setRotate(true);
    setView(0);
    setCloseView(false);
    setDemoState(INITIAL_DEMO_STATE);
    setPaused(false);
    pausedRef.current = false;
    travelTo(0);
  };

  const scrollToStop = useCallback(
    (idx: number, moveFocus = false) => {
      const clamped = Math.max(0, Math.min(STOP_ORDER.length - 1, idx));
      const el =
        clamped === 0 && heroCopyRef.current ? heroCopyRef.current : anchorRefs.current[clamped];
      if (el) {
        setPaused(false);
        pausedRef.current = false;
        const bounds = el.getBoundingClientRect();
        travelTo(Math.max(0, window.scrollY + bounds.top + (bounds.height - window.innerHeight) / 2), moveFocus ? el : undefined);
      }
    },
    [travelTo]
  );

  const handleCardActivate = (idx: number, e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, [role="button"]')) return;
    scrollToStop(idx);
  };

  const handleCardKeyDown = (idx: number, e: React.KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      scrollToStop(idx);
    } else if (e.key === 'ArrowDown' || e.key === 'PageDown') {
      e.preventDefault();
      scrollToStop(idx + 1, true);
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      scrollToStop(idx - 1, true);
    }
  };

  const setAnchorRef = (idx: number) => (el: HTMLElement | null) => {
    anchorRefs.current[idx] = el;
  };

  const activeStopMeta = STOP_ORDER[activeStopIndex] || STOP_ORDER[0];
  const progressPercent = ((activeStopIndex + 1) / STOP_ORDER.length) * 100;

  return (
    <div className="rb-showcase" ref={showcaseRef}>
      <div id="bar" ref={barRef} />
      <CityMapBackdrop />

      {/* Minimal Opening Screen Brand Header (Logo + RouteBridge Name Only, Fades Out on Scroll) */}
      <div id="intro-brand" aria-hidden={activeStopIndex > 0}>
        <BrandMark />
        <span className="intro-wm">RouteBridge</span>
      </div>

      <div className="station-title">
        <h1>Missed your bus<span>?</span></h1>
        <p>Find another ride to campus with college-approved shuttles.</p>
      </div>
      <div className="station-controls">
        {vanReady && (
          <div className="station-orbit">
            <button type="button" aria-label="Rotate shuttle left" onClick={() => { setRotate(false); setView(v => v - 1) }}><RotateCcw size={17} /></button>
            {!reducedMotion && <button type="button" aria-label={rotate ? "Pause rotation" : "Resume rotation"} onClick={() => setRotate(value => !value)}>{rotate ? <Pause size={17} /> : <Play size={17} />}</button>}
            <button type="button" aria-label="Rotate shuttle right" onClick={() => { setRotate(false); setView(v => v + 1) }}><RotateCw size={17} /></button>
            <button type="button" aria-label="Shuttle close-up" aria-pressed={closeView} onClick={() => setCloseView(value => !value)}>{closeView ? <ZoomOut size={18} /> : <ZoomIn size={18} />}</button>
          </div>
        )}
        <button type="button" className="station-tour" onClick={() => scrollToStop(0, true)}>Explore the journey <ArrowDown size={18} /></button>
      </div>

      <div className="showcase-app-actions" aria-label="RouteBridge application navigation">
        <ThemeControl />
        <Link className="nb" href="/login">
          Log in
        </Link>
        <Link className="nb app-link-primary" href="/signup">
          Create account
        </Link>
      </div>

      <nav inert className="topbar" aria-label="RouteBridge showcase">
        <a className="lockup" href="#top" aria-label="RouteBridge">
          <BrandMark />
          <span className="wm">RouteBridge</span>
        </a>
        <div className="ctl">
          <button
            className="nb"
            id="pause"
            type="button"
            aria-pressed={paused}
            onClick={() => setPaused((p) => !p)}
          >
            <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="6" y="4" width="4" height="16" />
              <rect x="14" y="4" width="4" height="16" />
            </svg>
            <span id="pl">{paused ? 'Resume van' : 'Pause van'}</span>
          </button>
          <button
            className="nb"
            id="reset"
            type="button"
            aria-label="Reset route"
            onClick={handleReset}
          >
            <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 3-6.7" />
              <path d="M3 4v5h5" />
            </svg>
            <span>Reset</span>
          </button>
        </div>
      </nav>

      <ol inert id="dots" aria-label="Story stops">
        {STOP_ORDER.map((stop, i) => (
          <li key={stop.name + i}>
            <button
              className={`dt${i < activeStopIndex ? ' done' : ''}`}
              type="button"
              aria-current={i === activeStopIndex ? 'step' : undefined}
              aria-label={`Go to stop ${i + 1}: ${stop.name}`}
              onClick={() => scrollToStop(i)}
            >
              <i />
              <span>
                {i + 1} · {stop.name}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div inert id="hud">
        <span className="meta" id="hn1">
          Stop {activeStopIndex + 1} of {STOP_ORDER.length}
        </span>
        <b id="hn2">{activeStopMeta.name}</b>
        <div className="hb" aria-hidden="true">
          <i id="hbi" style={{ width: `${progressPercent}%` }} />
        </div>
        <button className="nb" id="det" type="button" onClick={() => setDetailsOpen(true)}>
          Stop details
        </button>
      </div>

      <main id="top">
        <div
          className="wrap"
          id="wrap"
          ref={wrapRef}
          data-active-stop={activeStopIndex + 1}
          data-stop-name={activeStopMeta.name}
        >
          <ZigzagRoadLayer
            waypoints={roadLayout.waypoints}
            wrapWidth={roadLayout.wrapWidth}
            wrapHeight={roadLayout.wrapHeight}
            activeIndex={activeStopIndex}
            isCompact={roadLayout.isCompact}
            traceRef={traceRef}
            onSelectStop={(idx) => scrollToStop(idx)}
          />

          {/* 3D Realistic RouteBridge Shuttle Van */}
          <div
            id="vanc"
            ref={vancRef}
            className={vanFallback || !vanReady ? 'nofx' : undefined}
            data-close={closeView}
            data-rotate={rotate}
            data-testid="van-3d-stage"
            data-ready={vanReady ? '1' : '0'}
            aria-hidden="true"
          >
            <div id="vfb">
              <svg viewBox="0 0 120 154">
                <ellipse cx="60" cy="138" rx="44" ry="9" fill="rgba(0,0,0,0.52)" />
                <rect x="12" y="42" width="8" height="14" rx="2" fill="#18191A" stroke="#3E4037" strokeWidth="1.5" />
                <rect x="100" y="42" width="8" height="14" rx="2" fill="#18191A" stroke="#3E4037" strokeWidth="1.5" />
                <rect
                  x="20"
                  y="14"
                  width="80"
                  height="118"
                  rx="14"
                  fill="#F4C542"
                  stroke="#181A17"
                  strokeWidth="3"
                />
                <rect x="28" y="20" width="64" height="14" rx="4" fill="#141517" />
                <circle cx="34" cy="27" r="2.5" fill="#F4C542" />
                <circle cx="86" cy="27" r="2.5" fill="#F4C542" />
                <rect x="44" y="24" width="32" height="5" rx="2" fill="#F4C542" />
                <rect x="27" y="40" width="66" height="28" rx="5" fill="#0B0C0D" stroke="#181A17" strokeWidth="2" />
                <rect x="28" y="74" width="64" height="34" rx="4" fill="#F4C542" stroke="#181A17" strokeWidth="1.5" />
                <rect x="22" y="112" width="76" height="6" fill="#181A17" />
                <rect x="26" y="119" width="16" height="2.5" rx="1" fill="#F4C542" />
                <rect x="78" y="119" width="16" height="2.5" rx="1" fill="#F4C542" />
                <rect x="26" y="122" width="16" height="5" rx="2" fill="#FFF3D1" />
                <rect x="78" y="122" width="16" height="5" rx="2" fill="#FFF3D1" />
                <rect x="46" y="122" width="28" height="7" rx="2" fill="#181A17" />
                <circle cx="34" cy="136" r="9" fill="#111111" stroke="#F4C542" strokeWidth="2" />
                <circle cx="34" cy="136" r="3" fill="#F4C542" />
                <circle cx="86" cy="136" r="9" fill="#111111" stroke="#F4C542" strokeWidth="2" />
                <circle cx="86" cy="136" r="3" fill="#F4C542" />
              </svg>
            </div>
          </div>

          <p className="sr">
            RouteBridge transport fallback workflow across all stops: start, problem, the shift,
            verification, routes, route map, request, ranking, approval, boarding, parent visibility,
            updates, impact, roles, trust, boundaries and campus arrival.
          </p>

          {/* 1. Hero and RouteBridge introduction — Opens pure centered van, reveals roadside transit totem */}
          <section
            className={`hero-stage hero-opening${activeStopIndex === 0 ? ' here' : ''}`}
            id="hero"
            ref={setAnchorRef(0)}
            data-stop
            data-name="Start"
            data-sec="0"
          >
            <div
              className="hero-copy layout-totem"
              ref={heroCopyRef}
              tabIndex={0}
              aria-current={activeStopIndex === 0 ? 'step' : undefined}
              onClick={(e) => handleCardActivate(0, e)}
              onKeyDown={(e) => handleCardKeyDown(0, e)}
              onPointerMove={handleCardPointerMove}
              onPointerLeave={handleCardPointerLeave}
            >
              <span className="here-tag" aria-hidden="true">
                <i />
                Origin bay
              </span>
              <a className="lockup" href="#top">
                <BrandMark />
                <span className="wm">RouteBridge</span>
              </a>
              <h2>When the bus is missed, the journey should not stop.</h2>
              <p>
                RouteBridge connects verified students, colleges, operators, drivers, parents and
                approved fallback transport in one controlled workflow.
              </p>
              <ul className="markers">
                <li>
                  <StatusIcon kind="check" />
                  Verified route
                </li>
                <li>
                  <StatusIcon kind="pending" />
                  Approval required
                </li>
                <li>
                  <StatusIcon kind="check" />
                  Seats available
                </li>
              </ul>
              <div className="actions">
                <a className="btn p" href="#c-problem">
                  Explore the workflow
                </a>
                <a className="btn" href="#c-roles">
                  Product details
                </a>
              </div>
              <span className="scroll">
                <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 5v14" />
                  <path d="m19 12-7 7-7-7" />
                </svg>
                Follow the fallback route
              </span>
            </div>
          </section>

          {/* 2. The missed-bus problem — Chamfered incident sign & staggered failure nodes */}
          <article
            id="c-problem"
            ref={setAnchorRef(1)}
            tabIndex={0}
            aria-current={activeStopIndex === 1 ? 'step' : undefined}
            className={`story-mod layout-incident side-left rv${activeStopIndex === 1 ? ' here' : ''}`}
            data-stop
            data-name="Problem"
            data-sec="1"
            onClick={(e) => handleCardActivate(1, e)}
            onKeyDown={(e) => handleCardKeyDown(1, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="incident-head" aria-hidden="true">
              <span>INCIDENT REPORT // 01</span>
              <span className="sign-code">DISRUPTION</span>
            </div>
            <span className="eyebrow">
              <b>1</b>Problem
            </span>
            <h2>When the regular bus is missed, nothing connects.</h2>
            <div className="pg">
              {PROBLEMS.map(([title, desc, kind], i) => (
                <div className="pgi" key={title}>
                  <span className="no">0{i + 1}</span>
                  <span className="ico">
                    <StatusIcon kind={kind} />
                  </span>
                  <b>{title}</b>
                  <p>{desc}</p>
                </div>
              ))}
            </div>
          </article>

          {/* 3. From uncertainty to coordinated arrival — Borderless split route-line tracks */}
          <article
            ref={setAnchorRef(2)}
            tabIndex={0}
            aria-current={activeStopIndex === 2 ? 'step' : undefined}
            className={`story-mod layout-tracks side-right rv${activeStopIndex === 2 ? ' here' : ''}`}
            data-stop
            data-name="Before / after"
            data-sec="1"
            onClick={(e) => handleCardActivate(2, e)}
            onKeyDown={(e) => handleCardKeyDown(2, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="tracks-header">
              <span className="eyebrow">
                <b>2</b>The shift
              </span>
              <h3>From uncertainty to a coordinated arrival</h3>
            </div>
            <div className="split-grid">
              <div className="split-col split-before">
                <span className="lab">Without RouteBridge</span>
                <ol className="chain" aria-label="Without RouteBridge">
                  <li>Missed bus</li>
                  <li>Uncertainty</li>
                  <li>Unverified alternative</li>
                  <li>Delayed arrival</li>
                </ol>
              </div>
              <div className="split-divider" aria-hidden="true">
                <span>&rarr;</span>
              </div>
              <div className="split-col split-after">
                <span className="lab">With RouteBridge</span>
                <ol className="chain after" aria-label="With RouteBridge">
                  <li>RouteBridge</li>
                  <li>Verified options</li>
                  <li>Approval</li>
                  <li>Coordinated arrival</li>
                </ol>
              </div>
            </div>
          </article>

          {/* 4. Student and college verification — Notched campus transit ID gate pass */}
          <article
            ref={setAnchorRef(3)}
            tabIndex={0}
            aria-current={activeStopIndex === 3 ? 'step' : undefined}
            className={`story-mod layout-gatepass side-left rv${activeStopIndex === 3 ? ' here' : ''}`}
            data-stop
            data-name="Verify"
            data-sec="2"
            onClick={(e) => handleCardActivate(3, e)}
            onKeyDown={(e) => handleCardKeyDown(3, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="pass-slot" aria-hidden="true" />
            <div className="win-bar" aria-hidden="true">
              <span>ACCESS GATE // VERIFY 03</span>
              <span className="pass-id">ID-GATE</span>
            </div>
            <span className="eyebrow">
              <b>3</b>Verify
            </span>
            <h2>Only verified students get in.</h2>
            <div className="prof">
              <div className="av" aria-hidden="true">
                A
              </div>
              <div>
                <h3>Student A</h3>
                <p>Northbridge College · Year 2</p>
              </div>
            </div>
            <div className="actions">
              <StatusBadge kind="success" label="Account verified" />
              <StatusBadge kind="success" label="College verified" />
            </div>
            <p>
              Account and college information are verified before routes, stops or requests are
              visible. Unverified students do not get access.
            </p>
          </article>

          {/* 5. Approved routes, stops, and seats — Digital LED station departure display board */}
          <article
            ref={setAnchorRef(4)}
            tabIndex={0}
            aria-current={activeStopIndex === 4 ? 'step' : undefined}
            className={`story-mod layout-ledboard side-right rv${activeStopIndex === 4 ? ' here' : ''}`}
            data-stop
            data-name="Routes"
            data-sec="3"
            onClick={(e) => handleCardActivate(4, e)}
            onKeyDown={(e) => handleCardKeyDown(4, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="dash-bar" aria-hidden="true">
              <span>TRANSIT DISPLAY // APPROVED ROUTES</span>
              <span>3 ACTIVE</span>
            </div>
            <span className="eyebrow">
              <b>4</b>Discover
            </span>
            <h2>Approved routes, stops and seats.</h2>
            <div className="led-matrix">
              {ROUTES_DEMO.map(([code, desc, seats, kind, badgeText]) => (
                <div className="rt led-row" key={code}>
                  <div className="row2">
                    <b className="route-code">{code}</b>
                    <StatusBadge kind={kind} label={badgeText} />
                  </div>
                  <span className="muted">{desc}</span>
                  <div className="cap" role="img" aria-label={`${seats} of 20 seats available`}>
                    <i style={{ width: `${seats * 5}%` }} />
                  </div>
                  <span className="meta">{seats} of 20 seats available</span>
                </div>
              ))}
            </div>
          </article>

          {/* 6. Route details and map — Shuttle cab navigation window monitor */}
          <article
            ref={setAnchorRef(5)}
            tabIndex={0}
            aria-current={activeStopIndex === 5 ? 'step' : undefined}
            className={`story-mod layout-navwindow side-left rv${activeStopIndex === 5 ? ' here' : ''}`}
            data-stop
            data-name="Route map"
            data-sec="3"
            onClick={(e) => handleCardActivate(5, e)}
            onKeyDown={(e) => handleCardKeyDown(5, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="viewer-bar" aria-hidden="true">
              <span>CAB NAV WINDOW // R-01</span>
              <span>ROUTE VIEW</span>
            </div>
            <span className="eyebrow">
              <b>5</b>Route details
            </span>
            <h3>Stops, schedule and capacity</h3>
            <ScreenCard
              screenKey="routeDetail"
              onEnlarge={(k) => setLightboxScreen(k)}
            />
          </article>

          {/* 7. Missed-bus request — Roadside shuttle booking kiosk terminal */}
          <article
            id="c-request"
            ref={setAnchorRef(6)}
            tabIndex={0}
            aria-current={activeStopIndex === 6 ? 'step' : undefined}
            className={`story-mod layout-kiosk side-right rv${activeStopIndex === 6 ? ' here' : ''}`}
            data-stop
            data-name="Request"
            data-sec="4"
            onClick={(e) => handleCardActivate(6, e)}
            onKeyDown={(e) => handleCardKeyDown(6, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="term-bar" aria-hidden="true">
              <span>BOOKING KIOSK // REQUEST</span>
              <span>STEP 1-3</span>
            </div>
            <span className="eyebrow">
              <b>6</b>Request
            </span>
            <h2>Missed the bus? Ask for a fallback.</h2>
            <div className="inner" id="reqp">
              <RequestPanel state={demoState} onChange={setDemoState} />
            </div>
          </article>

          {/* 8. Ranked fallback recommendations — Irregular chamfered roadside transit signboard */}
          <article
            ref={setAnchorRef(7)}
            tabIndex={0}
            aria-current={activeStopIndex === 7 ? 'step' : undefined}
            className={`story-mod layout-roadsign side-left rv${activeStopIndex === 7 ? ' here' : ''}`}
            data-stop
            data-name="Ranking"
            data-sec="4"
            onClick={(e) => handleCardActivate(7, e)}
            onKeyDown={(e) => handleCardKeyDown(7, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="sign-header" aria-hidden="true">
              <span>TRANSIT PRIORITY SIGN</span>
              <span>BAY 07</span>
            </div>
            <span className="eyebrow">
              <b>7</b>Recommendations
            </span>
            <h3>Fallback options, ranked</h3>
            <ol className="plist">
              {FALLBACK_RANKING.map(([title, desc], i) => (
                <li key={title}>
                  <span className="nn">{i + 1}</span>
                  <div>
                    <b>{title}</b>
                    <p>{desc}</p>
                  </div>
                  {i === 3 ? <StatusBadge kind="info" label="Information only" /> : <span />}
                </li>
              ))}
            </ol>
            <div className="sign-posts" aria-hidden="true">
              <span />
              <span />
            </div>
          </article>

          {/* 9. College admin approval — College transport control-room screen */}
          <article
            id="c-approve"
            ref={setAnchorRef(8)}
            tabIndex={0}
            aria-current={activeStopIndex === 8 ? 'step' : undefined}
            className={`story-mod layout-controlroom side-right rv${activeStopIndex === 8 ? ' here' : ''}`}
            data-stop
            data-name="Approve"
            data-sec="5"
            onClick={(e) => handleCardActivate(8, e)}
            onKeyDown={(e) => handleCardKeyDown(8, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="win-bar win-bar-amber" aria-hidden="true">
              <span>CONTROL ROOM // APPROVAL QUEUE</span>
              <span>CHECKPOINT</span>
            </div>
            <span className="eyebrow">
              <b>8</b>Approve
            </span>
            <h2>A person decides. Nothing confirms automatically.</h2>
            <div className="inner" id="appp">
              <ApprovalPanel state={demoState} onChange={setDemoState} />
            </div>
          </article>

          {/* 10. Driver boarding and manifest — Driver cab boarding monitor */}
          <article
            ref={setAnchorRef(9)}
            tabIndex={0}
            aria-current={activeStopIndex === 9 ? 'step' : undefined}
            className={`story-mod layout-cabmanifest side-left rv${activeStopIndex === 9 ? ' here' : ''}`}
            data-stop
            data-name="Board"
            data-sec="6"
            onClick={(e) => handleCardActivate(9, e)}
            onKeyDown={(e) => handleCardKeyDown(9, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="clip-bar" aria-hidden="true">
              <span>DRIVER CAB MONITOR // BOARDING</span>
              <span>CURBSIDE</span>
            </div>
            <span className="eyebrow">
              <b>9</b>Board
            </span>
            <h2>The driver boards only approved passengers.</h2>
            <div className="inner" id="manp">
              <ManifestPanel state={demoState} />
            </div>
          </article>

          {/* 11. Parent visibility — Connected guardian dashboard panel */}
          <article
            ref={setAnchorRef(10)}
            tabIndex={0}
            aria-current={activeStopIndex === 10 ? 'step' : undefined}
            className={`story-mod layout-guardian side-right rv${activeStopIndex === 10 ? ' here' : ''}`}
            data-stop
            data-name="Parent"
            data-sec="7"
            onClick={(e) => handleCardActivate(10, e)}
            onKeyDown={(e) => handleCardKeyDown(10, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="guard-bar" aria-hidden="true">
              <span>GUARDIAN PORTAL // VISIBILITY</span>
              <span>LINKED</span>
            </div>
            <span className="eyebrow">
              <b>10</b>Parent visibility
            </span>
            <h2>Parents see the trip, not guesses.</h2>
            <div className="inner" id="parp">
              <ParentPanel state={demoState} />
            </div>
          </article>

          {/* 12. Notifications and updates — Open timeline attached directly to the road */}
          <article
            ref={setAnchorRef(11)}
            tabIndex={0}
            aria-current={activeStopIndex === 11 ? 'step' : undefined}
            className={`story-mod layout-roadtimeline side-left rv${activeStopIndex === 11 ? ' here' : ''}`}
            data-stop
            data-name="Updates"
            data-sec="7"
            onClick={(e) => handleCardActivate(11, e)}
            onKeyDown={(e) => handleCardKeyDown(11, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="timeline-header">
              <span className="eyebrow">
                <b>11</b>Notifications
              </span>
              <h3>Notification timeline</h3>
            </div>
            <TimelinePanel state={demoState} />
          </article>

          {/* 13. Product impact — Minimal typography and route-line section */}
          <article
            ref={setAnchorRef(12)}
            tabIndex={0}
            aria-current={activeStopIndex === 12 ? 'step' : undefined}
            className={`story-mod layout-impactline side-right rv${activeStopIndex === 12 ? ' here' : ''}`}
            data-stop
            data-name="Impact"
            data-sec="8"
            onClick={(e) => handleCardActivate(12, e)}
            onKeyDown={(e) => handleCardKeyDown(12, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="impact-header">
              <span className="eyebrow">
                <b>12</b>Impact
              </span>
              <h2>Connected roles, a completed route, a clearer outcome.</h2>
            </div>
            <div className="impg">
              {IMPACT_ITEMS.map(([title, desc]) => (
                <div className="big" key={title}>
                  {title}
                  <small>{desc}</small>
                </div>
              ))}
            </div>
          </article>

          {/* 14. Roles and screens — Multi-surface control-room workbench */}
          <article
            id="c-roles"
            ref={setAnchorRef(13)}
            tabIndex={0}
            aria-current={activeStopIndex === 13 ? 'step' : undefined}
            className={`story-mod layout-workbench side-left rv${activeStopIndex === 13 ? ' here' : ''}`}
            data-stop
            data-name="Roles"
            data-sec="8"
            onClick={(e) => handleCardActivate(13, e)}
            onKeyDown={(e) => handleCardKeyDown(13, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="win-bar" aria-hidden="true">
              <span>ROLE CONSOLE // MULTI-SURFACE WORKBENCH</span>
              <span>6 ROLES</span>
            </div>
            <span className="eyebrow">
              <b>13</b>Roles and screens
            </span>
            <div className="two">
              <div className="inner">
                <h2>Pick a role.</h2>
                <p>
                  Each role has controlled access and a specific responsibility. Select a screen to
                  inspect it.
                </p>
                <div className="rolesb">
                  {ROLES_LIST.map(([roleName], i) => (
                    <button
                      key={roleName}
                      type="button"
                      className="opt"
                      aria-pressed={selectedRoleIndex === i}
                      onClick={() => setSelectedRoleIndex(i)}
                    >
                      {roleName}
                    </button>
                  ))}
                </div>
              </div>
              <div id="rolescr">
                <ScreenCard
                  screenKey={ROLES_LIST[selectedRoleIndex][1]}
                  onEnlarge={(k) => setLightboxScreen(k)}
                />
              </div>
            </div>
          </article>

          {/* 15. Safety and trust — Bus-stop shelter governance information board */}
          <article
            ref={setAnchorRef(14)}
            tabIndex={0}
            aria-current={activeStopIndex === 14 ? 'step' : undefined}
            className={`story-mod layout-shelterboard side-right rv${activeStopIndex === 14 ? ' here' : ''}`}
            data-stop
            data-name="Trust"
            data-sec="8"
            onClick={(e) => handleCardActivate(14, e)}
            onKeyDown={(e) => handleCardKeyDown(14, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="plaque-tag" aria-hidden="true">
              SAFETY GOVERNANCE // VERIFIED
            </div>
            <span className="eyebrow">
              <b>14</b>Safety and trust
            </span>
            <h3>Built into the workflow</h3>
            <ul className="ul2">
              {TRUST_ITEMS.map((item) => (
                <li key={item}>
                  <StatusIcon kind="check" />
                  {item}
                </li>
              ))}
            </ul>
          </article>

          {/* 16. Product boundaries — Hard scope notice plaque */}
          <article
            ref={setAnchorRef(15)}
            tabIndex={0}
            aria-current={activeStopIndex === 15 ? 'step' : undefined}
            className={`story-mod layout-scopeplaque side-left rv${activeStopIndex === 15 ? ' here' : ''}`}
            data-stop
            data-name="Boundaries"
            data-sec="8"
            onClick={(e) => handleCardActivate(15, e)}
            onKeyDown={(e) => handleCardKeyDown(15, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Active stop
            </span>
            <div className="ledger-tag" aria-hidden="true">
              SCOPE BOUNDARIES // NON-GOALS
            </div>
            <span className="eyebrow">
              <b>15</b>Boundaries
            </span>
            <h3>What RouteBridge does not do</h3>
            <ul className="ul2">
              {BOUNDARY_ITEMS.map((item) => (
                <li key={item}>
                  <StatusIcon kind="rejected" />
                  {item}
                </li>
              ))}
            </ul>
          </article>

          {/* 17. Final RouteBridge call-to-action — Campus terminal arrival pavilion */}
          <section
            className={`hero-stage cta-stage layout-arrivalgate${activeStopIndex === 16 ? ' here' : ''}`}
            id="c-cta"
            ref={setAnchorRef(16)}
            tabIndex={0}
            aria-current={activeStopIndex === 16 ? 'step' : undefined}
            data-stop
            data-name="College"
            data-sec="9"
            onClick={(e) => handleCardActivate(16, e)}
            onKeyDown={(e) => handleCardKeyDown(16, e)}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <span className="here-tag" aria-hidden="true">
              <i />
              Arrival · College
            </span>
            <a className="lockup" href="#top">
              <BrandMark />
              <span className="wm">RouteBridge</span>
            </a>
            <h2>A missed bus should be a transport decision, not a crisis.</h2>
            <p>
              RouteBridge turns an unexpected missed trip into a verified, visible and
              approval-based next step.
            </p>
            <div className="actions">
              <a className="btn p" href="/login">
                Log in
              </a>
              <a className="btn" href="/dashboard">
                Dashboard
              </a>
              <Link className="btn" href="/routes">
                Routes
              </Link>
            </div>
            <p className="muted">
              Access verified college routes, approval queues and live passenger manifests in
              RouteBridge.
            </p>
            <p className="showcase-credit">Built by Muhammad Waqas · HackOdisha 6.0</p>
          </section>
        </div>
      </main>

      <LightboxModal screenKey={lightboxScreen} onClose={() => setLightboxScreen(null)} />
      <StopDetailsModal
        open={detailsOpen}
        stopIndex={activeStopIndex}
        totalStops={STOP_ORDER.length}
        stopName={activeStopMeta.name}
        secIndex={activeStopMeta.sec}
        onClose={() => setDetailsOpen(false)}
      />
    </div>
  );
}



