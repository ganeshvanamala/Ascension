import { terrainRocks } from './terrainLayout.ts'
import { chamber, chamberFloor, chamberSolids } from './chamber.ts'

export type Position = { x: number; y: number; z: number }
export type GroundPoint = Pick<Position, 'x' | 'z'>
type VerticalBounds = { id: string; bottom: number; top: number }
export type Block = VerticalBounds & { kind: 'box'; x: number; z: number; width: number; depth: number; angle?: number; walkable?: true }
export type Round = VerticalBounds & { kind: 'round'; x: number; z: number; radius: number }
export type Solid = Block | Round

export const gateZ = -12
export const stairTop = 2.52
export const stairs = { x: 0, z: -5.72, width: 15.04, depth: 0.57, spacing: 0.49, count: 12 }
export const spawn: Readonly<Position> = { x: -1.15, y: 0, z: 15.5 }
export const bounds = { minX: -21.1, maxX: 21.1, minZ: chamber.z - chamber.radius - 0.9, maxZ: 34.2 }
export const guardianDestination: Readonly<Position> = { x: -3.65, y: 1.26, z: -8.08 }
export const guardianPosition: Readonly<Position> = { x: -3.72, y: 1.89, z: -9.68 }
export const gateHinge = { x: 3.04, z: -11.44 }
export const doorApproach: Readonly<Position> = { x: 0, y: 2.31, z: -10.45 }
export const insideThreshold: Readonly<Position> = { x: 0, y: stairTop, z: -13.15 }
export const vestibuleSpawn: Readonly<Position> = { x: 0, y: stairTop, z: -15.05 }
export const sentinels = [
  { x: -9.78, z: -2.05, scale: 1.67, base: 0 },
  { x: 9.66, z: -0.3, scale: 1.93, base: 0 },
  { x: -3.72, z: -9.68, scale: 0.62, base: 2.47 },
] as const

export const braziers = [-1, 1].flatMap((side) => Array.from({ length: 9 }, (_, index) => ({
  x: side * 8.7, z: 2.8 + index * 4.7, lit: index % 2 === 0,
})))

export const ruins = [
  { id: 'west-cloister', x: -14.5, z: 3.8, width: 1.05, depth: 6.8, height: 2.7 },
  { id: 'west-return', x: -17.3, z: 7.1, width: 6.5, depth: 0.84, height: 1.7 },
  { id: 'east-cloister', x: 15.9, z: 4.2, width: 0.95, depth: 7.2, height: 2.4 },
  { id: 'east-return', x: 18.2, z: 8.1, width: 5.5, depth: 0.84, height: 1.7 },
  { id: 'south-west', x: -11, z: 34.2, width: 20.2, depth: 1.55, height: 2.5 },
  { id: 'south-east', x: 11, z: 34.2, width: 20.2, depth: 1.55, height: 2.4 },
  { id: 'west-boundary', x: -21.1, z: 9.4, width: 1.05, depth: 49.6, height: 2.3 },
  { id: 'east-boundary', x: 21.1, z: 9.4, width: 1.05, depth: 49.6, height: 2.45 },
] as const

export const brokenColumns = [
  { x: -11.7, z: 4.8, height: 3.5, radius: 0.56 }, { x: -11.7, z: 8.1, height: 1.55, radius: 0.55 },
  { x: -14, z: 11.4, height: 2.35, radius: 0.65 }, { x: 13, z: 3.7, height: 3.6, radius: 0.58 },
  { x: 13, z: 7.8, height: 2.4, radius: 0.58 }, { x: 16.3, z: 11.4, height: 1.36, radius: 0.62 },
] as const

export const courtyardRocks = [
  { x: -12.3, z: 19, scale: 1.32 }, { x: -16.1, z: 22.2, scale: 1.87 },
  { x: 12.25, z: 17.6, scale: 1.15 }, { x: 16.1, z: 22.6, scale: 1.62 },
  { x: -1.13, z: 33.95, scale: 1.42 }, { x: 0.93, z: 34.2, scale: 1.55 },
  { x: -18.8, z: 30.3, scale: 1.66 }, { x: 18.65, z: 31.2, scale: 1.67 },
] as const

export const votiveSite = { x: -16.75, z: 1.25, width: 2.16, depth: 1.58, height: 1.72 }

function box(id: string, x: number, z: number, width: number, depth: number, top: number, bottom = 0): Block {
  return { kind: 'box', id, x, z, width, depth, bottom, top }
}

function round(id: string, x: number, z: number, radius: number, top: number, bottom = 0): Round {
  return { kind: 'round', id, x, z, radius, bottom, top }
}

export const stairSurfaces: readonly Block[] = Array.from({ length: stairs.count }, (_, index) => ({
  ...box(`step-${index + 1}`, stairs.x, stairs.z - stairs.spacing * index, stairs.width, stairs.depth,
    (index + 1) * stairTop / stairs.count), walkable: true,
}))

const terrace: Block = { ...box('palace-terrace', 0, -19.45, 41.5, 16.3, stairTop), walkable: true }
const kerbs: Block[] = [-1, 1].map((side) => ({ ...box(`paving-kerb-${side}`, side * 7.24, 16.25, 0.59, 43.7, 0.175), walkable: true }))
export const floors = [...stairSurfaces, terrace, ...kerbs, chamberFloor(stairTop)]

const permanentSolids: readonly Solid[] = [
  ...floors,
  ...chamberSolids(stairTop),
  box('south-safety', 0, bounds.maxZ + 0.34, 48, 0.68, 12, -1),
  ...([-1, 1] as const).flatMap((side) => [
    box(`palace-wall-${side}`, side * 12, -15.65, 17.68, 6.77, 21, stairTop),
    box(`vestibule-wall-${side}`, side * 3.25, -15.3, 0.48, 6.2, 10.5, stairTop),
    box(`palace-wing-${side}`, side * 12, -12.5, 17.5, 1.7, 18, stairTop),
    box(`entrance-jamb-${side}`, side * 3.95, -11.74, 1.4, 0.97, 13, stairTop),
    round(`door-column-${side}`, side * 4.64, gateZ + 0.64, 0.78, 15.1, stairTop),
    round(`outer-column-${side}`, side * 5.9, gateZ - 0.22, 0.92, 16, stairTop),
    box(`stair-ledge-${side}`, side * 7.61, -8.65, 0.7, 5.7, stairTop + 0.4),
  ]),
  ...sentinels.slice(0, 2).map(({ x, z, scale, base }, index) => box(`statue-${index + 1}`, x, z, 2.56 * scale, 2.17 * scale, base + 4.66 * scale, base)),
  round('ancient-guardian', guardianPosition.x, guardianPosition.z, 0.56, guardianPosition.y + 2.5, guardianPosition.y),
  ...braziers.map(({ x, z, lit }, index) => box(`brazier-${index + 1}`, x, z, 1.19, 1.06, lit ? 1.22 : 0.94)),
  ...ruins.map((ruin) => box(ruin.id, ruin.x, ruin.z, ruin.width, ruin.depth, ruin.height)),
  box('votive-altar', votiveSite.x, votiveSite.z, votiveSite.width, votiveSite.depth, votiveSite.height),
  ...brokenColumns.map(({ x, z, height, radius }, index) => round(`ruin-column-${index + 1}`, x, z, radius * 1.46, height + 0.27)),
  ...courtyardRocks.map(({ x, z, scale }, index) => round(`courtyard-rock-${index + 1}`, x, z, scale * 0.95, scale * 1.02)),
  ...terrainRocks.filter(({ x, z, scale }) => Math.abs(x) - scale < 22 && z - scale < 35 && scale > 0.39)
    .map(({ x, z, scale }, index) => round(`cliff-rock-${index + 1}`, x, z, scale, scale * 0.89)),
]

export const solids: readonly Solid[] = [...permanentSolids, box('closed-door', 0, -11.41, 6.52, 0.46, 12.35, stairTop)]
export const openSolids: readonly Solid[] = [...permanentSolids,
  ...[-1, 1].map((side) => box(`opened-leaf-${side}`, side * gateHinge.x, gateHinge.z - 1.53, 0.57, 3.25, 12.3, stairTop)),
]
