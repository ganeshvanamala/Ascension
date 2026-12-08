import { essences } from '../content/essences.ts'
import type { Block, GroundPoint, Solid } from './courtyard.ts'

export const chamber = {
  z: -35.62, radius: 17.4, wallThickness: 0.81, sectors: 48, height: 12.5,
  thresholdZ: -21.48, altarRadius: 3.02, pedestalRadius: 1.19,
}

export const chamberEntrance = { x: 0, z: chamber.thresholdZ - 0.55 }
export const altarApproach = { x: 0, z: chamber.z + chamber.altarRadius + 0.8 }

export const pedestals = essences.map((essence, index) => {
  const angle = Math.PI + index * Math.PI * 2 / essences.length
  const x = Math.sin(angle), z = Math.cos(angle)
  return {
    essence, angle, x: x * 10.65, z: chamber.z + z * 10.65,
    approach: { x: x * 8.55, z: chamber.z + z * 8.55 },
  }
})

export const chamberWalls = Array.from({ length: chamber.sectors }, (_, index) => index)
  .filter((index) => index > 1 && index < chamber.sectors - 1)
  .map((index) => {
    const angle = index * Math.PI * 2 / chamber.sectors
    return { index, angle, x: Math.sin(angle) * chamber.radius, z: chamber.z + Math.cos(angle) * chamber.radius }
  })

export const wallSpan = 2 * (chamber.radius + chamber.wallThickness / 2) * Math.tan(Math.PI / chamber.sectors)

export const chamberColumns = chamberWalls.filter(({ index }) => index % 4 === 0).map(({ angle }) => ({
  angle, x: Math.sin(angle) * 15.86, z: chamber.z + Math.cos(angle) * 15.86, radius: 0.78,
}))

export function insideChamber(point: GroundPoint) {
  return Math.hypot(point.x, point.z - chamber.z) < chamber.radius + chamber.wallThickness / 2
}

export function chamberFloor(floor: number): Block {
  return { kind: 'box', id: 'chamber-floor', x: 0, z: chamber.z + 0.05, width: 36.2, depth: 36.3,
    bottom: 0, top: floor, walkable: true }
}

export function chamberSolids(floor: number): Solid[] {
  return [
    ...[-1, 1].map((side): Solid => ({ kind: 'box', id: `chamber-jamb-${side}`, x: side * 3.05, z: -18.26,
      width: 0.58, depth: 0.42, bottom: floor, top: floor + 4 })),
    ...chamberWalls.map(({ index, angle, x, z }): Solid => ({ kind: 'box', id: `chamber-wall-${index}`, x, z,
      angle, width: wallSpan + 0.08, depth: chamber.wallThickness, bottom: floor, top: floor + chamber.height })),
    ...chamberColumns.map(({ x, z, radius }, index): Solid => ({ kind: 'round', id: `chamber-column-${index}`, x, z,
      radius, bottom: floor, top: floor + 11.7 })),
    ...pedestals.map(({ essence, x, z }): Solid => ({ kind: 'round', id: `pedestal-${essence.id}`, x, z,
      radius: chamber.pedestalRadius, bottom: floor, top: floor + 2.1 })),
    { kind: 'round', id: 'dormant-altar', x: 0, z: chamber.z, radius: chamber.altarRadius, bottom: floor, top: floor + 1.6 },
  ]
}
