'use client'

import { useEffect, useRef } from 'react'
import * as THREE from 'three'

function outlined(geometry: THREE.BufferGeometry, fill: number, stroke: number) {
  const group = new THREE.Group()
  group.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: fill, roughness: 0.45, metalness: 0.1 })))
  group.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: stroke })))
  return group
}

export function HeroRouteScene() {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = hostRef.current
    if (!element) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    } catch {
      return
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.setClearColor(0x000000, 0)
    renderer.domElement.setAttribute('aria-hidden', 'true')
    element.appendChild(renderer.domElement)
    element.classList.add('is-ready')

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100)
    const baseCamera = new THREE.Vector3(0.4, 5.2, 10.2)
    camera.position.copy(baseCamera)

    const ambient = new THREE.AmbientLight(0xffffff, 1.15)
    const keyLight = new THREE.DirectionalLight(0xfafaf7, 1.1)
    keyLight.position.set(5, 10, 6)
    scene.add(ambient, keyLight)

    const grid = new THREE.GridHelper(16, 16, 0x3b3832, 0x262420)
    grid.position.y = -0.18
    scene.add(grid)

    const primaryRoute = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5.8, 0, 2.4),
      new THREE.Vector3(-2.6, 0, 0.4),
      new THREE.Vector3(0.4, 0.05, 1.7),
      new THREE.Vector3(3.1, 0.08, -0.4),
      new THREE.Vector3(5.6, 0.1, -2.0),
    ])

    const casingTube = new THREE.Mesh(
      new THREE.TubeGeometry(primaryRoute, 84, 0.28, 8, false),
      new THREE.MeshBasicMaterial({ color: 0x0b0b0b }),
    )
    const activeTube = new THREE.Mesh(
      new THREE.TubeGeometry(primaryRoute, 84, 0.16, 8, false),
      new THREE.MeshBasicMaterial({ color: 0xf4c542 }),
    )
    scene.add(casingTube, activeTube)

    const partnerRoute = new THREE.CatmullRomCurve3([
      primaryRoute.getPointAt(0.32),
      new THREE.Vector3(-0.2, 0, 3.6),
      new THREE.Vector3(2.8, 0, 3.8),
    ])
    scene.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(partnerRoute, 36, 0.08, 6, false),
        new THREE.MeshBasicMaterial({ color: 0xb8d8ba }),
      ),
    )

    const stopFractions = [0.04, 0.32, 0.64, 0.96]
    const pulseRings: THREE.Mesh[] = []

    stopFractions.forEach((fraction, index) => {
      const point = primaryRoute.getPointAt(fraction)
      const isFinal = index === stopFractions.length - 1
      const pad = outlined(
        new THREE.CylinderGeometry(isFinal ? 0.44 : 0.34, isFinal ? 0.44 : 0.34, 0.2, 20),
        isFinal ? 0xf4c542 : 0xfafaf7,
        0x111111,
      )
      pad.position.set(point.x, 0.16, point.z)
      scene.add(pad)

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.56, 24),
        new THREE.MeshBasicMaterial({ color: isFinal ? 0xb8d8ba : 0xf4c542, side: THREE.DoubleSide, transparent: true, opacity: 0.75 }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.set(point.x, 0.06, point.z)
      scene.add(ring)
      pulseRings.push(ring)

      if (isFinal) {
        const campusBlock = outlined(new THREE.BoxGeometry(1.15, 1.05, 1.15), 0xfafaf7, 0x111111)
        campusBlock.position.set(point.x, 0.72, point.z)
        scene.add(campusBlock)
      }
    })

    const approvalArch = outlined(new THREE.TorusGeometry(0.7, 0.1, 8, 24), 0xb8d8ba, 0x111111)
    const archPos = primaryRoute.getPointAt(0.5)
    approvalArch.position.set(archPos.x, 0.92, archPos.z)
    scene.add(approvalArch)

    const shuttle = new THREE.Group()
    const body = outlined(new THREE.BoxGeometry(0.95, 0.58, 1.65), 0xf4c542, 0x111111)
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.12, 1.25),
      new THREE.MeshStandardMaterial({ color: 0xfafaf7, roughness: 0.4 }),
    )
    roof.position.y = 0.34
    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(0.78, 0.22, 0.04),
      new THREE.MeshBasicMaterial({ color: 0x111111 }),
    )
    windshield.position.set(0, 0.08, 0.84)
    shuttle.add(body, roof, windshield)
    scene.add(shuttle)

    let pointerX = 0
    let pointerY = 0
    const onPointerMove = (event: PointerEvent) => {
      const rect = element.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      pointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 2
      pointerY = ((event.clientY - rect.top) / rect.height - 0.5) * 2
    }
    const onPointerLeave = () => {
      pointerX = 0
      pointerY = 0
    }
    element.addEventListener('pointermove', onPointerMove)
    element.addEventListener('pointerleave', onPointerLeave)

    const resize = () => {
      const width = element.clientWidth || 1
      const height = element.clientHeight || 1
      renderer.setSize(width, height)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(element)
    resize()

    const renderFrame = (progress: number, time: number) => {
      const point = primaryRoute.getPointAt(progress)
      const tangent = primaryRoute.getTangentAt(progress)
      shuttle.position.set(point.x, 0.48, point.z)
      shuttle.lookAt(point.x + tangent.x, 0.48, point.z + tangent.z)

      approvalArch.rotation.y = Math.sin(time * 0.8) * 0.45
      pulseRings.forEach((ring, idx) => {
        const wave = ((time * 0.9 + idx * 0.28) % 1)
        const scale = 0.85 + wave * 0.55
        ring.scale.set(scale, scale, 1)
        const material = ring.material as THREE.MeshBasicMaterial
        material.opacity = 0.72 * (1 - wave * 0.85)
      })

      camera.position.x += (baseCamera.x + pointerX * 1.15 - camera.position.x) * 0.06
      camera.position.y += (baseCamera.y - pointerY * 0.55 - camera.position.y) * 0.06
      camera.lookAt(0, 0.2, 0.4)
      renderer.render(scene, camera)
    }

    if (reducedMotion) {
      renderFrame(0.48, 0.2)
    }

    let animationFrame = 0
    let elapsed = 0
    const animate = () => {
      if (reducedMotion) return
      elapsed += 0.012
      const progress = (elapsed * 0.16) % 1
      renderFrame(progress, elapsed)
      animationFrame = requestAnimationFrame(animate)
    }
    if (!reducedMotion) {
      animationFrame = requestAnimationFrame(animate)
    }

    return () => {
      cancelAnimationFrame(animationFrame)
      resizeObserver.disconnect()
      element.removeEventListener('pointermove', onPointerMove)
      element.removeEventListener('pointerleave', onPointerLeave)
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh
        mesh.geometry?.dispose()
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        materials.forEach((material) => material?.dispose())
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return (
    <div className="hero-route-scene-wrap" ref={hostRef} role="img" aria-label="3D RouteBridge shuttle corridor preview">
      <span className="hero-route-scene-label">3D Corridor · Verified Shuttle Fallback</span>
    </div>
  )
}
