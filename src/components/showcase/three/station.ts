import * as THREE from 'three'

export function buildStation(
  group: THREE.Group,
  track: (geometry: THREE.BufferGeometry, material: THREE.Material, opacity?: number) => void,
) {
  const slab = new THREE.BoxGeometry()
  const stone = new THREE.MeshStandardMaterial({ color: 0x444950, roughness: 0.96 })
  const edge = new THREE.MeshStandardMaterial({ color: 0x1e2227 })
  const line = new THREE.MeshStandardMaterial({ color: 0xf4ac12 })
  const white = new THREE.MeshStandardMaterial({ color: 0xeeeeea })
  const wood = new THREE.MeshStandardMaterial({ color: 0x886036 })
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x252933, roughness: 1 })
  const leaves = new THREE.MeshStandardMaterial({ roughness: 1 })
  for (const material of [stone, edge, line, white, wood, asphalt]) track(slab, material)

  function block(
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
  ) {
    const mesh = new THREE.Mesh(slab, material)
    mesh.position.set(x, y, z)
    mesh.scale.set(width, height, depth)
    mesh.castShadow = height > 0.2
    mesh.receiveShadow = true
    group.add(mesh)
  }

  block(edge, 0, -0.22, 0, 12.4, 0.26, 7.25)
  block(asphalt, 0, -0.055, 0, 12.4, 0.11, 7.25)
  const crown = new THREE.DodecahedronGeometry(1)
  track(crown, leaves)
  const foliage = new THREE.InstancedMesh(crown, leaves, 360)
  foliage.castShadow = true
  const dummy = new THREE.Object3D()
  let index = 0
  const color = new THREE.Color()
  for (const side of [-1, 1]) {
    block(stone, side * 4.58, 0.055, -0.98, 3.24, 0.12, 5.28)
    block(line, side * 2.99, 0.118, -0.98, 0.065, 0.01, 5.28)
    block(line, side * 4.58, 0.118, 1.6, 3.24, 0.01, 0.07)
    block(white, side * 2.72, 0.006, -1, 0.04, 0.01, 5.2)
    for (let i = 0; i < 6; i++) {
      block(edge, side * 4.58, 0.116, -3.35 + i * 0.87, 3.24, 0.004, 0.012)
      block(white, side * (3.3 + i * 0.5), 0.008, 2.6, 0.24, 0.008, 1.32)
    }
    for (const z of [-2.65, 0.75]) {
      const x = side * 5.67
      block(stone, x, 0.33, z, 0.78, 0.48, 0.78)
      block(edge, x, 0.58, z, 0.68, 0.035, 0.68)
      block(wood, x, 1.13, z, 0.105, 1.22, 0.105)
      for (let i = 0; i < 90; i++) {
        const angle = i * 2.39996
        const h = i / 45 - 1
        const r = 0.5 * Math.sqrt(1 - h * h) * (0.88 + 0.16 * Math.sin(i * 43))
        dummy.position.set(x + r * Math.cos(angle), 2 + h * 0.85, z + r * Math.sin(angle))
        dummy.rotation.set(angle, h, i)
        dummy.scale.setScalar(0.16 + 0.085 * Math.cos(i * 53))
        dummy.updateMatrix()
        foliage.setMatrixAt(index, dummy.matrix)
        foliage.setColorAt(
          index++,
          color.setHSL(0.26 + 0.045 * Math.sin(i), 0.34, 0.21 + 0.09 * h + 0.055 * Math.cos(i)),
        )
      }
    }
  }
  group.add(foliage)
  return () => foliage.dispose()
}
