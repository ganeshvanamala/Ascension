import { canTraverse, groundAt, maxStep, occupies } from './collision.ts'
import { bounds, doorApproach, guardianDestination, insideThreshold } from './courtyard.ts'
import type { GroundPoint, Position } from './courtyard.ts'
import { altarApproach, chamberEntrance, pedestals } from './chamber.ts'
import type { EssenceId } from '../content/essences.ts'

const spacing = 0.49
const firstX = bounds.minX + spacing / 2
// Align the rows on the stair pitch so each row climbs at most one riser.
const firstZ = -54.62
const cols = Math.floor((bounds.maxX - firstX) / spacing) + 1
const rows = Math.floor((bounds.maxZ - firstZ) / spacing) + 1

export function atGuardian(point: Position) {
  return Math.hypot(point.x - guardianDestination.x, point.z - guardianDestination.z) < 1.24 &&
    Math.abs(point.y - groundAt(guardianDestination.x, guardianDestination.z)) < 0.48 &&
    canTraverse(point, guardianDestination)
}

type Destination = 'guardian' | 'door' | 'threshold' | 'chamber-entry' | 'altar' | EssenceId
const destinations = new Map<Destination, GroundPoint>([
  ['guardian', guardianDestination], ['door', doorApproach], ['threshold', insideThreshold], ['chamber-entry', chamberEntrance], ['altar', altarApproach],
  ...pedestals.map(({ essence, approach }): [EssenceId, GroundPoint] => [essence.id, approach]),
])
const fields = new Map<Destination, ReturnType<typeof buildField>>()

function buildField(destination: GroundPoint, gateOpen: boolean) {
  const nodes = Array.from({ length: cols * rows }, (_, index) => {
    const x = firstX + index % cols * spacing
    const z = firstZ + Math.floor(index / cols) * spacing
    return { x, z, y: groundAt(x, z) }
  })
  const open = nodes.map((point) => occupies(point, maxStep, gateOpen))
  const parent = new Int32Array(nodes.length).fill(-1)
  const queue: number[] = []
  nodes.forEach((point, index) => {
    if (open[index] && Math.hypot(point.x - destination.x, point.z - destination.z) < 1.15 && canTraverse(point, destination, gateOpen)) {
      parent[index] = index
      queue.push(index)
    }
  })
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]
    const column = current % cols
    const row = Math.floor(current / cols)
    for (const neighbor of [column > 0 ? current - 1 : -1, column + 1 < cols ? current + 1 : -1,
      row > 0 ? current - cols : -1, row + 1 < rows ? current + cols : -1]) {
      if (neighbor < 0 || !open[neighbor] || parent[neighbor] !== -1 ||
          Math.abs(nodes[neighbor].y - nodes[current].y) > maxStep) continue
      parent[neighbor] = current
      queue.push(neighbor)
    }
  }
  return { nodes, parent }
}

export function routeToDestination(position: GroundPoint, goal: Destination): GroundPoint[] {
  const destination = destinations.get(goal)
  if (!destination) return []
  const gateOpen = goal !== 'guardian' && goal !== 'door'
  if (canTraverse(position, destination, gateOpen)) return [position, destination]
  let field = fields.get(goal)
  if (!field) {
    field = buildField(destination, gateOpen)
    fields.set(goal, field)
  }
  const { nodes, parent } = field
  const column = Math.round((position.x - firstX) / spacing)
  const row = Math.round((position.z - firstZ) / spacing)
  let best = -1
  let closest = Infinity
  for (let z = Math.max(0, row - 3); z <= Math.min(rows - 1, row + 3); z++) {
    for (let x = Math.max(0, column - 3); x <= Math.min(cols - 1, column + 3); x++) {
      const index = z * cols + x
      if (parent[index] < 0) continue
      const distance = Math.hypot(nodes[index].x - position.x, nodes[index].z - position.z)
      if (distance < closest && canTraverse(position, nodes[index], gateOpen)) {
        best = index
        closest = distance
      }
    }
  }
  if (best < 0) return []
  const path: GroundPoint[] = [{ ...position }, nodes[best]]
  while (parent[best] !== best) {
    best = parent[best]
    path.push(nodes[best])
  }
  path.push(destination)
  const route = [path[0]]
  for (let origin = 0; origin < path.length - 1;) {
    let next = path.length - 1
    while (next > origin + 1 && !canTraverse(path[origin], path[next], gateOpen)) next--
    if (!canTraverse(path[origin], path[next], gateOpen)) return route
    route.push(path[next])
    origin = next
  }
  return route
}

export function routeToGuardian(position: GroundPoint) {
  return routeToDestination(position, 'guardian')
}

export function routeToNearbyOrb(position: GroundPoint, claimed: readonly EssenceId[] = []) {
  const nearby = pedestals.filter(({ essence }) => !claimed.includes(essence.id)).map((pedestal) => ({
    ...pedestal, distance: Math.hypot(pedestal.x - position.x, pedestal.z - position.z),
  })).sort((a, b) => a.distance - b.distance)
  if (!nearby.length) return routeToDestination(position, 'altar')
  for (const { essence } of nearby) {
    const route = routeToDestination(position, essence.id)
    if (route.length > 1) return route
  }
  return []
}
