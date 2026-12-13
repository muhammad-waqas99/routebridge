'use client'

import { useEffect, useRef } from 'react'
import * as THREE from 'three'

function colorFromCss(element: HTMLElement, name: string, fallback: string) {
  const value = getComputedStyle(element).getPropertyValue(name).trim()
  return new THREE.Color(value || fallback)
}

function outlined(geometry: THREE.BufferGeometry, fill: THREE.Color, stroke: THREE.Color) {
  const group = new THREE.Group()
  group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: fill })))
  group.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: stroke })))
  return group
}

function routeTube(route: THREE.CatmullRomCurve3, radius: number) {
  return new THREE.TubeGeometry(route, 100, radius, 6, false)
}

export function LoginRouteScene() {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = host.current
    if (!element) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    } catch {
      return
    }

    const routeColor = colorFromCss(element, '--route-active', '#F4C542')
    const casingColor = colorFromCss(element, '--route-casing', '#111111')
    const accentColor = colorFromCss(element, '--accent', '#B8D8BA')
    const paperColor = colorFromCss(element, '--stop-fill', '#FAFAF7')
    const strokeColor = colorFromCss(element, '--stop-stroke', '#111111')

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.setClearColor(0x000000, 0)
    renderer.domElement.setAttribute('aria-hidden', 'true')
    element.appendChild(renderer.domElement)
    element.classList.add('is-ready')

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100)
    camera.position.set(0, 7, 13)
    scene.add(new THREE.AmbientLight(0xffffff, 1.2))

    const route = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-7, 0, 4),
      new THREE.Vector3(-3, 0, 1),
      new THREE.Vector3(0, 0, 3),
      new THREE.Vector3(3, 0, 0),
      new THREE.Vector3(7, 0, -3),
    ])

    scene.add(
      new THREE.Mesh(routeTube(route, 0.34), new THREE.MeshBasicMaterial({ color: casingColor })),
      new THREE.Mesh(routeTube(route, 0.2), new THREE.MeshBasicMaterial({ color: routeColor })),
    )

    const stopPositions = [0, 0.25, 0.5, 0.75].map((position) => route.getPointAt(position))
    stopPositions.forEach((position, index) => {
      const stop = outlined(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 18), paperColor, strokeColor)
      stop.position.set(position.x, 0.25, position.z)
      scene.add(stop)
      const node = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshBasicMaterial({ color: accentColor }))
      node.position.set(position.x, 0.57, position.z)
      scene.add(node)
      if (index === stopPositions.length - 1) {
        const destination = outlined(new THREE.BoxGeometry(1.7, 1.7, 1.7), casingColor, strokeColor)
        destination.position.set(position.x, 1, position.z)
        scene.add(destination)
      }
    })

    const checkpoint = outlined(new THREE.TorusGeometry(0.82, 0.12, 6, 20), paperColor, strokeColor)
    checkpoint.position.set(0, 1.15, 3)
    checkpoint.rotation.x = Math.PI / 2
    scene.add(checkpoint)

    const branch = new THREE.CatmullRomCurve3([
      route.getPointAt(0.3),
      new THREE.Vector3(-2, 0, 6),
      new THREE.Vector3(2, 0, 7),
    ])
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(branch.getPoints(24)), new THREE.LineBasicMaterial({ color: accentColor })))

    const bus = outlined(new THREE.BoxGeometry(1.3, 0.8, 2.1), routeColor, strokeColor)
    const busWindow = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.25, 0.04), new THREE.MeshBasicMaterial({ color: casingColor }))
    busWindow.position.set(0, 0.18, 1.06)
    bus.add(busWindow)
    scene.add(bus)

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

    let animationFrame = 0
    let elapsed = 0
    const animate = () => {
      elapsed += 0.004
      const progress = (Math.sin(elapsed) + 1) / 2
      const position = route.getPointAt(progress)
      const tangent = route.getTangentAt(progress)
      bus.position.set(position.x, 0.65, position.z)
      bus.lookAt(position.x + tangent.x, 0.65, position.z + tangent.z)
      checkpoint.rotation.z += 0.004
      camera.lookAt(0, 0, 0)
      renderer.render(scene, camera)
      animationFrame = requestAnimationFrame(animate)
    }
    animate()

    return () => {
      cancelAnimationFrame(animationFrame)
      resizeObserver.disconnect()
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
    <div className="auth-route-scene" ref={host} role="img" aria-label="RouteBridge verified route network">
      <span className="auth-route-fallback">Verified routes · approval checkpoint · available seats</span>
    </div>
  )
}
