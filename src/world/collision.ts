import { bounds, floors, openSolids, solids } from './courtyard.ts'
import type { Block, GroundPoint, Position, Solid } from './courtyard.ts'
import { insideChamber } from './chamber.ts'

export const playerRadius = 0.31
export const playerHeight = 1.86
export const maxStep = 0.255
const skin = 0.001
const epsilon = 0.000001

export function insideBox(x: number, z: number, solid: Block, padding = 0) {
  const localX = x - solid.x, localZ = z - solid.z
  const cos = solid.angle ? Math.cos(solid.angle) : 1
  const sin = solid.angle ? Math.sin(solid.angle) : 0
  return Math.abs(localX * cos - localZ * sin) < solid.width / 2 + padding &&
    Math.abs(localX * sin + localZ * cos) < solid.depth / 2 + padding
}

function overlaps(x: number, z: number, solid: Solid, padding: number) {
  return solid.kind === 'box' ? insideBox(x, z, solid, padding) :
    (x - solid.x) ** 2 + (z - solid.z) ** 2 < (solid.radius + padding) ** 2
}

export function groundAt(x: number, z: number, ceiling = Infinity) {
  let height = 0
  for (const floor of floors) {
    if (floor.top <= ceiling + skin && floor.top > height && insideBox(x, z, floor, skin)) height = floor.top
  }
  return height
}

function blocksPlayer(solid: Solid, y: number, step: number) {
  const top = solid.kind === 'box' && solid.walkable ? y + step : y + skin
  return solid.bottom < y + playerHeight && solid.top > top + skin
}

export function occupies(position: Position, step = maxStep, gateOpen = false) {
  const { x, y, z } = position
  return x > bounds.minX && x < bounds.maxX && z > bounds.minZ && z < bounds.maxZ &&
    (z >= -18.21 || (z >= -19.7 && Math.abs(x) < 3.42) || insideChamber(position)) &&
    !(gateOpen ? openSolids : solids).some((solid) => blocksPlayer(solid, y, step) && overlaps(x, z, solid, playerRadius - skin))
}

type Hit = { time: number; nx: number; nz: number }

function slab(origin: number, delta: number, center: number, half: number): [number, number] | undefined {
  const offset = origin - center
  if (Math.abs(delta) < epsilon) return Math.abs(offset) >= half ? undefined : [-Infinity, Infinity]
  const near = (-half - offset) / delta
  const far = (half - offset) / delta
  return near < far ? [near, far] : [far, near]
}

function castHorizontal(x: number, z: number, dx: number, dz: number, solid: Solid, padding: number): Hit | undefined {
  if (solid.kind === 'box') {
    const cos = solid.angle ? Math.cos(solid.angle) : 1
    const sin = solid.angle ? Math.sin(solid.angle) : 0
    const vx = dx * cos - dz * sin, vz = dx * sin + dz * cos
    const offsetX = x - solid.x, offsetZ = z - solid.z
    const sx = slab(offsetX * cos - offsetZ * sin, vx, 0, solid.width / 2 + padding)
    const sz = slab(offsetX * sin + offsetZ * cos, vz, 0, solid.depth / 2 + padding)
    if (!sx || !sz) return
    const time = Math.max(sx[0], sz[0])
    if (time < -epsilon || time > 1 || time >= Math.min(sx[1], sz[1])) return
    const nx = sx[0] > sz[0] ? -Math.sign(vx) : 0
    const nz = sx[0] > sz[0] ? 0 : -Math.sign(vz)
    return { time: Math.max(time, 0), nx: nx * cos + nz * sin, nz: nz * cos - nx * sin }
  }

  const ox = x - solid.x
  const oz = z - solid.z
  const parallel = ox * dx + oz * dz
  const speed = dx * dx + dz * dz
  const radius = solid.radius + padding
  const discriminant = parallel * parallel - speed * (ox * ox + oz * oz - radius * radius)
  if (parallel >= 0 || discriminant < 0) return
  const time = (-parallel - Math.sqrt(discriminant)) / speed
  if (time < -epsilon || time > 1) return
  return { time: Math.max(0, time), nx: (ox + dx * time) / radius, nz: (oz + dz * time) / radius }
}

export function slideCapsule(position: Position, dx: number, dz: number, step: number, gateOpen = false, extraSolids: readonly Solid[] = []) {
  let { x, z } = position
  let contact = ''
  for (let iteration = 0; iteration < 4 && Math.hypot(dx, dz) > epsilon; iteration++) {
    let hit: (Hit & { id: string }) | undefined
    for (const solid of [...(gateOpen ? openSolids : solids), ...extraSolids]) {
      if (!blocksPlayer(solid, position.y, step)) continue
      const impact = castHorizontal(x, z, dx, dz, solid, playerRadius)
      if (impact && (!hit || impact.time < hit.time)) hit = { ...impact, id: solid.id }
    }
    if (!hit) return { x: x + dx, z: z + dz, contact }
    contact ||= hit.id
    x += dx * hit.time + hit.nx * skin
    z += dz * hit.time + hit.nz * skin
    dx *= 1 - hit.time
    dz *= 1 - hit.time
    const into = Math.min(0, dx * hit.nx + dz * hit.nz)
    dx -= into * hit.nx
    dz -= into * hit.nz
  }
  return { x, z, contact }
}

export function canTraverse(from: GroundPoint, to: GroundPoint, gateOpen = false) {
  const distance = Math.hypot(to.x - from.x, to.z - from.z)
  const samples = Math.max(1, Math.ceil(distance / 0.16))
  let y = groundAt(from.x, from.z)
  for (let index = 0; index <= samples; index++) {
    const x = from.x + (to.x - from.x) * index / samples
    const z = from.z + (to.z - from.z) * index / samples
    const height = groundAt(x, z)
    if (Math.abs(height - y) > maxStep || !occupies({ x, z, y: height }, maxStep, gateOpen)) return false
    y = height
  }
  return true
}

export function cameraClearance(anchor: Position, desired: Position, padding = 0.24, gateOpen = false) {
  const dx = desired.x - anchor.x
  const dy = desired.y - anchor.y
  const dz = desired.z - anchor.z
  let closest = 1
  for (const solid of gateOpen ? openSolids : solids) {
    const width = solid.kind === 'box' ? solid.width / 2 : solid.radius
    const depth = solid.kind === 'box' ? solid.depth / 2 : solid.radius
    const angle = solid.kind === 'box' ? solid.angle : undefined
    const cos = angle ? Math.cos(angle) : 1, sin = angle ? Math.sin(angle) : 0
    const x = anchor.x - solid.x, z = anchor.z - solid.z
    const sx = slab(x * cos - z * sin, dx * cos - dz * sin, 0, width + padding)
    const sy = slab(anchor.y, dy, (solid.top + solid.bottom) / 2, (solid.top - solid.bottom) / 2 + padding)
    const sz = slab(x * sin + z * cos, dx * sin + dz * cos, 0, depth + padding)
    if (!sx || !sy || !sz) continue
    const enter = Math.max(sx[0], sy[0], sz[0])
    const exit = Math.min(sx[1], sy[1], sz[1])
    if (enter >= 0 && enter < exit && enter < closest) closest = enter
  }
  const length = Math.hypot(dx, dy, dz)
  return closest < 1 ? Math.max(0, closest - 0.04 / Math.max(length, 0.04)) : 1
}
