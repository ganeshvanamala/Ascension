import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, Quaternion, Vector3 } from 'three'
import { makeRandom } from '../utils/random'
import type { GeometryBatch } from './geometryBatch'
import { mountains, terrainRocks } from '../world/terrainLayout'
import { chamber } from '../world/chamber'

export const falls = [[-26.8, -25.7, 12.6, 1.75], [29.5, -34.4, 17.2, 2.85]] as const

function mountain(batch: GeometryBatch, x: number, z: number, width: number, height: number, seed: number, distant: boolean) {
  const random = makeRandom(seed)
  const position: number[] = []
  const uv: number[] = []
  const indices: number[] = []
  const segments = 32
  const rows = 13
  const ridges = Array.from({ length: segments }, () => 0.69 + random() * 0.51)
  const slope = random() - 0.45
  for (let row = 0; row <= rows; row++) {
    const t = row / rows
    for (let step = 0; step <= segments; step++) {
      const angle = Math.PI * 2 * step / segments
      const strata = 1 + 0.08 * Math.cos(t * 35 + angle * 2) + 0.045 * Math.sin(t * 91 + angle * 7)
      const rim = (1 - t) ** 0.72 * (0.72 + 0.28 * Math.cos(angle * 4 + row * 0.19)) * ridges[step % segments] * strata
      const offset = random() - 0.5
      const localX = Math.cos(angle) * width * rim + slope * width * t ** 1.5
      const localZ = Math.sin(angle) * width * rim * 0.79 + Math.sin(t * 2.5) * width * 0.1
      position.push(localX, height * (t + offset * 0.12 * Math.sin(t * Math.PI)), localZ)
      uv.push(step / segments * 4, t * 3 + Math.cos(angle * 2) * 0.16)
      if (row && step) {
        const current = row * (segments + 1) + step
        const prior = current - segments - 1
        indices.push(prior - 1, current - 1, prior, current - 1, current, prior)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  const rock = geometry.toNonIndexed()
  geometry.dispose()
  rock.computeVertexNormals()
  batch.add(distant ? 'distant' : 'terrain', rock, [x, -3, z])
}

export function buildTerrain(batch: GeometryBatch, nearChamber: GeometryBatch) {
  for (const { x, z, width, height, seed, distant } of mountains.filter((entry) => entry.z < 0)) {
    const overlapsChamber = Math.hypot(x, z - chamber.z) < chamber.radius + 1.25 * width
    mountain(overlapsChamber ? nearChamber : batch, x, z, width, height, seed, distant)
  }
  for (const { x, z, scale, angle, worn } of terrainRocks) {
    const rotation = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), angle)
    batch.add(worn ? 'weathered' : 'terrain', new IcosahedronGeometry(1, 1), [x, scale * 0.25 - 0.08, z], rotation, [scale, scale * 0.64, scale * 0.87])
  }
}

export function buildValley(batch: GeometryBatch) {
  const random = makeRandom(49613)
  for (const [x, z, height, width] of falls) {
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? -1 : 1
      const y = height * (i + 0.22) / 9
      const center = x + side * (width * 0.68 + random() * 4.3)
      batch.add(i % 5 ? 'terrain' : 'weathered', new IcosahedronGeometry(1, 1), [center, y - 0.65, z - 1.06],
        new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), random()),
        [2.4 + random() * 2.4, 1.6 + random() * 1.6, 2.1 + random() * 2.8])
    }
    batch.add('terrain', new IcosahedronGeometry(1, 1), [x, height - 0.5, z - 1.09], undefined, [width * 1.4, 1.12, 3.8])
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 21; i++) {
      const x = side * (22.6 + random() * 13.2), z = -24.6 + random() * 61.15
      const height = 1.2 + random() ** 1.2 * 5.3
      const width = height * (0.16 + random() * 0.14)
      batch.rod('cedar', [x, -0.15, z], [x + 0.13, height * 0.92, z], width * 0.12, width * 0.035, 5)
      for (let crown = 0; crown < 4; crown++) {
        const r = width * (1 - crown * 0.17)
        batch.add('foliage', new CylinderGeometry(r * 0.08, r, height * (0.48 - crown * 0.046), 7),
          [x + (random() - 0.5) * width * 0.3, height * (0.33 + crown * 0.19), z + (random() - 0.5) * r * 0.4])
      }
    }
  }
}

export function buildFlank(batch: GeometryBatch, side: number) {
  for (const ridge of mountains.filter((entry) => entry.z >= 0 && entry.x * side > 0)) {
    mountain(batch, ridge.x, ridge.z, ridge.width, ridge.height, ridge.seed, ridge.distant)
  }
}
