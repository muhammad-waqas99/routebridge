'use client'

import { useEffect, useRef } from 'react'

import {
  mountRealisticVan,
  type RealisticVanController,
  type VanRenderState,
} from '@/lib/three/realisticVan'

type LoginRouteSceneProps = {
  doorOpen?: boolean
  parked?: boolean
  cardSide?: VanRenderState['cardSide']
  introProgress?: number
}

export function LoginRouteScene({
  doorOpen = false,
  parked = true,
  cardSide = 'center',
  introProgress = 0,
}: LoginRouteSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const controllerRef = useRef<RealisticVanController | null>(null)
  const latestStateRef = useRef<VanRenderState>({
    velocity: 0,
    heading: 0,
    parked,
    cardSide,
    doorOpen,
    introProgress,
  })

  useEffect(() => {
    latestStateRef.current = {
      velocity: 0,
      heading: 0,
      parked,
      cardSide,
      doorOpen,
      introProgress,
    }
    controllerRef.current?.updateState(latestStateRef.current)
  }, [doorOpen, parked, cardSide, introProgress])

  useEffect(() => {
    const element = hostRef.current
    if (!element) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const controller = mountRealisticVan(element, reducedMotion, () => {
      element.classList.add('is-ready')
    })

    if (!controller) return

    controllerRef.current = controller
    controller.updateState(latestStateRef.current)

    return () => {
      controllerRef.current = null
      element.classList.remove('is-ready')
      controller.dispose()
    }
  }, [])

  return (
    <div
      aria-label="RouteBridge 3D college shuttle showcase"
      className="auth-route-scene auth-van-scene"
      ref={hostRef}
      role="img"
    >
      <span className="auth-route-fallback">RouteBridge 3D college shuttle</span>
    </div>
  )
}
