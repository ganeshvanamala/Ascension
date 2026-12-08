import {
  BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, FrontSide, MeshStandardMaterial, SphereGeometry,
} from 'three'
import type { GeometryBatch, Point } from './geometryBatch'
import type { PalaceMaterial } from '../materials/palaceMaterials'

// Each ring describes the center and the two horizontal radii of a sculpted form.
export type LoftRing = readonly [height: number, x: number, z: number, width: number, depth: number]

export function sculptedLoft(rings: LoftRing[], segments: number, pleats = 0) {
  const positions: number[] = []
  const uv: number[] = []
  const indices: number[] = []
  rings.forEach(([height, x, z, width, depth], row) => {
    const v = row / (rings.length - 1)
    for (let column = 0; column <= segments; column++) {
      const u = column / segments
      const angle = 2 * Math.PI * u
      const fold = 1 + pleats * (0.65 * Math.cos(angle * 8 + v * 2) + 0.35 * Math.sin(angle * 13 - v * 2))
      positions.push(x + Math.cos(angle) * width * fold, height, z + Math.sin(angle) * depth * fold)
      uv.push(u, v)
      if (row && column) {
        const next = row * (segments + 1) + column
        const prev = next - segments - 1
        indices.push(prev - 1, next - 1, prev, next - 1, next, prev)
      }
    }
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function buildSentinel(batch: GeometryBatch, x: number, z: number, scale: number, base = 0, refined = false) {
  const stone = 'statue'
  const trim = 'statueTrim'
  const point = (xx: number, yy: number, zz: number): Point => [x + xx * scale, base + yy * scale, z + zz * scale]
  const ellipsoid = (material: PalaceMaterial, position: Point, dimensions: Point) => batch.add(
    material, new SphereGeometry(1, 18, 12), point(...position), undefined,
    [dimensions[0] * scale, dimensions[1] * scale, dimensions[2] * scale],
  )
  const carve = (material: PalaceMaterial, rings: LoftRing[], folds: number) => batch.add(
    material, sculptedLoft(rings, 32, folds), point(0, 0, 0), undefined, [scale, scale, scale],
  )
  batch.box('weathered', point(0, 0.29, 0), [2.42 * scale, 0.58 * scale, 1.91 * scale], 0.13 * scale)
  batch.box('bevel', point(0, 0.62, 0), [2.56 * scale, 0.2 * scale, 2.04 * scale], 0.047 * scale)
  batch.box('bronze', point(0, 0.49, 0.996), [1.62 * scale, 0.09 * scale, 0.064 * scale], 0.02 * scale)
  batch.box('dark', point(0, 0.26, 0.958), [1.93 * scale, 0.25 * scale, 0.14 * scale], 0.04 * scale)
  batch.box('weathered', point(0, 0.25, 1.027), [1.79 * scale, 0.14 * scale, 0.075 * scale], 0.013 * scale)
  for (let i = -4; i <= 4; i++) {
    batch.rod('bronze', point(i * 0.184, 0.198, 1.073), point(i * 0.184 + 0.076, 0.301, 1.073), 0.016 * scale)
  }

  carve(stone, [
    [0.68, 0, 0.12, 0.03, 0.05], [0.72, 0, 0.12, 0.91, 0.65], [1.05, 0.01, 0.12, 0.84, 0.57],
    [1.7, -0.03, 0.08, 0.73, 0.49], [2.26, -0.01, 0.035, 0.57, 0.38], [2.68, 0, 0.03, 0.57, 0.33],
    [3.04, 0, 0.022, 0.81, 0.41], [3.27, 0, 0.014, 0.86, 0.37], [3.43, 0, 0.02, 0.64, 0.28],
    [3.52, 0.01, 0.03, 0.34, 0.21], [3.6, 0.01, 0.02, 0.04, 0.05],
  ], 0.1)
  carve(trim, [
    [3.59, 0, -0.025, 0.32, 0.28], [3.77, 0, -0.01, 0.46, 0.344], [4.05, 0, 0.002, 0.46, 0.367],
    [4.27, 0, -0.016, 0.42, 0.31], [4.43, 0, -0.035, 0.29, 0.23], [4.5, 0, -0.065, 0.03, 0.059],
  ], 0.09)
  carve(stone, [
    [3.52, 0, 0.2, 0.04, 0.07], [3.62, 0, 0.23, 0.22, 0.23], [3.8, 0, 0.27, 0.29, 0.242],
    [4.02, 0, 0.24, 0.29, 0.202], [4.17, 0, 0.209, 0.24, 0.19], [4.24, 0, 0.19, 0.05, 0.04],
  ], 0)
  carve(trim, [
    [3.17, 0, 0.37, 0.04, 0.04], [3.35, 0.02, 0.43, 0.14, 0.085], [3.55, 0, 0.41, 0.22, 0.167],
    [3.74, 0, 0.39, 0.256, 0.152], [3.83, 0, 0.408, 0.24, 0.075],
  ], 0.17)
  ellipsoid(stone, [0, 3.94, 0.472], [0.083, 0.17, 0.126])
  for (const side of [-1, 1]) {
    ellipsoid('dark', [side * 0.143, 4.005, 0.417], [0.12, 0.037, 0.026])
    ellipsoid(trim, [side * 0.146, 4.049, 0.411], [0.128, 0.048, 0.05])
    batch.curve(trim, [point(side * 0.15, 3.49, 0.29), point(side * 0.56, 3.31, 0.34),
      point(side * 0.41, 2.94, 0.41), point(side * 0.12, 2.63, 0.412)], scale * 0.057, 12)
    batch.curve(trim, [point(side * 0.23, 4.32, 0.23), point(side * 0.34, 4.11, 0.29),
      point(side * 0.37, 3.83, 0.33), point(side * 0.28, 3.56, 0.38)], scale * 0.039, 16)
    for (let fold = 0; fold < 4; fold++) {
      const offset = 0.14 * fold
      batch.curve(fold % 2 ? stone : trim, [point(side * (0.12 + offset * 0.72), 2.5 - 0.1 * fold, 0.39),
        point(side * (0.11 + offset * 0.7), 1.84, 0.569 - offset * 0.19),
        point(side * (0.18 + offset), 1.18, 0.646 - offset * 0.22),
        point(side * (0.33 + offset), 0.73, 0.66 - offset * 0.27)], 0.039 * scale, 14)
    }
  }
  batch.curve(stone, [point(-0.65, 3.24, 0.07), point(-0.85, 2.77, 0.15), point(-0.75, 2.37, 0.37), point(-0.59, 1.84, 0.46)], 0.16 * scale, 14)
  batch.curve(stone, [point(0.69, 3.23, 0.07), point(0.85, 2.79, 0.19), point(0.77, 2.51, 0.55), point(1.02, 2.34, 0.68)], 0.185 * scale, 14)
  ellipsoid(stone, [1.01, 2.36, 0.65], [0.18, 0.16, 0.143])
  batch.rod('bronze', point(1.05, 0.72, 0.69), point(1.04, 4.37, 0.69), scale * 0.046, scale * 0.042, 9)
  batch.ring('gold', point(1.04, 4.31, 0.69), 0.204 * scale, 0.032 * scale, 30)
  batch.add('bronze', new CylinderGeometry(0.01, 0.13 * scale, 0.22 * scale, 7), point(1.04, 4.56, 0.69))
  if (!refined) return

  // Weathered cheek planes and broken ridges follow the original stone silhouette.
  for (const side of [-1, 1]) {
    ellipsoid(stone, [side * 0.19, 3.89, 0.423], [0.11, 0.135, 0.052])
    batch.curve('weathered', [point(side * 0.055, 3.985, 0.448), point(side * 0.153, 4.005, 0.442), point(side * 0.244, 3.98, 0.382)], 0.016 * scale, 8)
    batch.curve(trim, [point(side * 0.23, 3.97, 0.45), point(side * 0.205, 3.77, 0.52), point(side * 0.10, 3.43, 0.49)], 0.029 * scale, 11)
    batch.curve('weathered', [point(side * 0.71, 3.37, 0.21), point(side * 0.59, 3.16, 0.393), point(side * 0.41, 3.01, 0.435)], 0.042 * scale, 11)
    for (let fold = 0; fold < 3; fold++) {
      const offset = fold * 0.1
      batch.curve(stone, [point(side * (0.48 + offset), 1.97 - offset * 2, 0.35), point(side * (0.42 + offset), 1.21, 0.51), point(side * (0.54 + offset), 0.78, 0.51)], 0.035 * scale, 13)
    }
  }
  batch.rod('dark', point(-0.23, 0.55, 1.033), point(-0.37, 0.52, 1.041), 0.014 * scale)
  batch.rod('dark', point(-0.37, 0.52, 1.041), point(-0.48, 0.405, 1.036), 0.01 * scale)
}

export function createShadowMaterial(cloth = false) {
  return new MeshStandardMaterial({
    color: cloth ? '#111115' : '#0b0b0e',
    roughness: 0.9,
    side: cloth ? DoubleSide : FrontSide,
  })
}
