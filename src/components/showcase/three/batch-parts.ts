import { Mesh, type BufferGeometry, type Object3D } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export function batchParts(root: Object3D, resources: Array<{ dispose: () => void }>) {
  const groups: Object3D[] = []
  root.traverse((node) => {
    if (node.children.length > 1) groups.push(node)
  })
  for (const parent of groups) {
    const batches = new Map<string, Mesh[]>()
    for (const part of parent.children) {
      if (
        !(part instanceof Mesh) ||
        part.type !== 'Mesh' ||
        !part.visible ||
        part.children.length ||
        Array.isArray(part.material) ||
        part.material.opacity < 1 ||
        part.material.map
      )
        continue
      const shape: BufferGeometry = part.geometry
      const key = [
        part.material.uuid,
        part.castShadow,
        part.receiveShadow,
        part.renderOrder,
        Boolean(shape.index),
        ...Object.keys(shape.attributes).sort(),
      ].join('/')
      const bucket = batches.get(key) ?? []
      bucket.push(part)
      batches.set(key, bucket)
    }
    for (const parts of batches.values()) {
      if (parts.length < 2) continue
      const geometries = parts.map((part) => {
        part.updateMatrix()
        return part.geometry.clone().applyMatrix4(part.matrix)
      })
      const geometry = mergeGeometries(geometries)
      geometries.forEach((shape) => shape.dispose())
      if (!geometry) continue
      const first = parts[0]
      const combined = new Mesh(geometry, first.material)
      combined.castShadow = first.castShadow
      combined.receiveShadow = first.receiveShadow
      combined.renderOrder = first.renderOrder
      resources.push(geometry)
      parent.remove(...parts)
      parent.add(combined)
    }
  }
}
