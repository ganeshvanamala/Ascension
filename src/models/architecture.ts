import { BufferGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, LatheGeometry, Shape, Vector2 } from 'three'
import type { GeometryBatch, Point } from './geometryBatch'
import type { PalaceMaterial } from '../materials/palaceMaterials'
import { makeRandom } from '../utils/random'
import { braziers, gateZ, stairSurfaces, stairTop } from '../world/courtyard'

const spring = 9.15

function archShape(radius: number, bottom: number, springLine: number) {
  const shape = new Shape().moveTo(-radius, bottom).lineTo(radius, bottom).lineTo(radius, springLine)
  shape.absarc(0, springLine, radius, 0, Math.PI, false)
  return shape.closePath()
}

function archFill(batch: GeometryBatch, material: PalaceMaterial, x: number, z: number, radius: number, bottom: number, springLine: number) {
  batch.add(material, new ExtrudeGeometry(archShape(radius, bottom, springLine), {
    depth: 0.21, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: 1, curveSegments: 20,
  }), [x, 0, z])
}

function archCourse(batch: GeometryBatch, x: number, z: number, inner: number, thickness: number, springLine: number, bottom: number, material: PalaceMaterial, pieces = 21) {
  const outer = inner + thickness
  const depth = 0.34
  const point = (radius: number, angle: number) => [radius * Math.cos(angle), radius * Math.sin(angle)] as const
  for (let index = 0; index < pieces; index++) {
    const start = Math.PI * index / pieces + 0.009
    const end = Math.PI * (index + 1) / pieces - 0.009
    const wedge = new Shape().moveTo(...point(inner, start)).lineTo(...point(outer, start))
    wedge.lineTo(...point(outer, end)).lineTo(...point(inner, end)).closePath()
    batch.add(material, new ExtrudeGeometry(wedge, {
      depth, bevelEnabled: true, bevelSize: 0.027, bevelThickness: 0.027, bevelSegments: 1,
    }), [x, springLine, z])
  }
  const blockCount = Math.max(1, Math.round((springLine - bottom) / 0.57))
  const height = (springLine - bottom) / blockCount
  for (const sign of [-1, 1]) {
    for (let course = 0; course < blockCount; course++) {
      batch.box(material, [x + sign * (inner + thickness / 2), bottom + height * (course + 0.5), z + depth / 2], [thickness, height - 0.035, depth], 0.033)
    }
  }
}

export function sigil(batch: GeometryBatch, x: number, y: number, z: number, radius: number, lit = false) {
  const material = lit ? 'ember' : 'gold'
  batch.ring('bronze', [x, y, z], radius * 1.05, radius * 0.046, 40)
  batch.ring(material, [x, y, z + 0.05], radius * 0.79, radius * 0.018, 40)
  batch.ring(material, [x, y, z + 0.06], radius * 0.5, radius * 0.015, 32)
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4
    const next = angle + Math.PI / 4
    const tip = (r: number, a: number): Point => [x + r * Math.cos(a), y + r * Math.sin(a), z + 0.09]
    batch.rod(material, tip(radius * 0.93, angle), tip(radius * 0.28, next), radius * 0.018)
    batch.rod(material, tip(radius * 0.28, angle), tip(radius * 0.93, next), radius * 0.018)
    batch.rod('gold', tip(radius * 1.14, angle), tip(radius * 0.91, angle), radius * 0.028)
  }
}

export function pillar(batch: GeometryBatch, x: number, y: number, z: number, height: number, radius: number, interior = false) {
  const at = (r: number, h: number, angle = 0): Point =>
    [x + Math.sin(angle) * r * radius, y + h * height, z + Math.cos(angle) * r * radius]
  const molding = (material: PalaceMaterial, profile: number[][]) =>
    batch.add(material, new LatheGeometry(profile.map(([r, h]) => new Vector2(r * radius, h * height)), 24), [x, y, z])
  const base = [[1.38, 0.019], [1.38, 0.044], [1.45, 0.052], [1.45, 0.065], [1.28, 0.073],
    [1.25, 0.083], [1.28, 0.09], [1.28, 0.097], [1.05, 0.102], [0.95, 0.124], [0.93, 0.148]]
  molding('bevel', base)
  molding('bevel', [[0.81, 0.822], [0.86, 0.841], [0.91, 0.848], [0.91, 0.866], [1.07, 0.884],
    [1.17, 0.904], [1.29, 0.926], [1.29, 0.939], [1.16, 0.945], [1.4, 0.958], [1.4, 0.981]])
  const profile = [[0.145, 0.94, 0], [0.184, 0.925, 1], [0.35, 0.91, 1],
    [0.58, 0.855, 1], [0.785, 0.80, 1], [0.828, 0.818, 0]]
  const positions: number[] = [], uv: number[] = [], indices: number[] = []
  const sides = 60
  for (const [row, [h, r, fluted]] of profile.entries()) {
    for (let i = 0; i <= sides; i++) {
      const angle = i / sides * Math.PI * 2
      const groove = (0.5 + 0.5 * Math.cos(angle * 12)) ** 1.8
      positions.push(...at(r - groove * 0.14 * fluted, h, angle))
      uv.push(i / sides * 1.7, h * height / 2.8)
      if (row && i) {
        const end = row * (sides + 1) + i, start = end - sides - 1
        indices.push(start - 1, start, end - 1, start, end, end - 1)
      }
    }
  }
  const shaft = new BufferGeometry()
  shaft.setAttribute('position', new Float32BufferAttribute(positions, 3))
  shaft.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  shaft.setIndex(indices)
  shaft.computeVertexNormals()
  batch.add(interior ? 'jade' : 'weathered', shaft, [0, 0, 0])
  for (const [r, h] of [[1.25, 0.09], [0.92, 0.153], [0.88, 0.855], [1.29, 0.932], [1.4, 0.968]]) {
    batch.ring(interior ? 'gold' : 'bronze', at(0, h), r * radius, 0.035 * radius, 24, true)
  }
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4
    batch.rod('bronze', at(0.91, 0.859, a), at(1.28, 0.923, a), radius * 0.033, radius * 0.09, 5)
    batch.rod('gold', at(1.03, 0.89, a), at(1.28, 0.924, a + 0.14), radius * 0.031, radius * 0.013, 5)
  }
  batch.box('bevel', [x, y + height * 0.994, z], [radius * 2.85, 0.27, radius * 2.85], 0.065)
  batch.box('basalt', [x, y + 0.08, z], [radius * 2.89, 0.22, radius * 2.89], 0.063)
}

function tower(batch: GeometryBatch, x: number, width: number, height: number, z: number, passageHeight = 0) {
  batch.box('masonry', [x, stairTop + (height + passageHeight) * 0.5, z - 3], [width, height - passageHeight, 6.1], 0.21)
  const bandWidths = [0.26, 0.12, 0.32, 0.36]
  for (const fraction of [0.14, 0.36, 0.63, 0.84, 0.99]) {
    if (height * fraction - 0.4 < passageHeight) continue
    bandWidths.forEach((thickness, i) => {
      batch.box(i % 2 ? 'dark' : 'bevel', [x, stairTop + height * fraction + (i - 1.5) * 0.15, z - 2.75], [width + i * 0.32, thickness, 6.36 + i * 0.28], 0.054)
    })
  }
  for (const sign of [-1, 1]) {
    const corner = x + sign * (width / 2 - 0.44)
    const base = Math.max(0.48, passageHeight)
    pillar(batch, corner, stairTop + base, z + 0.06, height * 0.77 + 0.48 - base, 0.32)
    batch.box('weathered', [corner, stairTop + height * 0.89, z + 0.14], [0.65, height * 0.21, 0.55], 0.085)
  }
  for (const fraction of [0.43, 0.71]) {
    const bottom = stairTop + height * fraction
    archFill(batch, 'soot', x, z + 0.11, width * 0.2, bottom, bottom + height * 0.1)
    archCourse(batch, x, z + 0.26, width * 0.2, 0.21, bottom + height * 0.1, bottom, 'bevel', 9)
    batch.box('bronze', [x, bottom + height * 0.045, z + 0.37], [0.51, height * 0.085, 0.08], 0.022)
    for (let i = -1; i <= 1; i++) {
      batch.box('ember', [x + i * 0.13, bottom + height * 0.045, z + 0.43], [0.042, height * 0.066, 0.045])
    }
  }
  for (let i = -2; i <= 2; i++) {
    batch.box('bevel', [x + i * width * 0.21, stairTop + height + 0.53, z + 0.2], [width * 0.16, 0.95 + 0.16 * (2 - Math.abs(i)), 1.14], 0.08)
  }
  const roof = [x, stairTop + height + 0.88, z - 2.65] as const
  const roofProfile = [[0.56, 0], [0.56, 0.18], [0.5, 0.25], [0.45, 0.52], [0.39, 0.8],
    [0.324, 1.18], [0.27, 1.54], [0.195, 1.97], [0.126, 2.39], [0.067, 2.74], [0.036, 3.09]]
  batch.add('basalt', new LatheGeometry(roofProfile.map(([r, h]) => new Vector2(r * width, h)), 20), roof)
  for (const [r, h] of [[0.55, 0.19], [0.445, 0.54], [0.265, 1.55], [0.121, 2.42]]) {
    batch.ring('bronze', [x, roof[1] + h, roof[2]], width * r, 0.052, 24, true)
  }
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3
    batch.curve('bevel', [[0.545, 0.16], [0.405, 0.76], [0.27, 1.53], [0.127, 2.4], [0.035, 3.08]]
      .map(([r, h]): Point => [x + Math.sin(a) * width * r, roof[1] + h, roof[2] + Math.cos(a) * width * r]), 0.042, 9)
  }
  batch.add('gold', new CylinderGeometry(0.022, 0.19, 1.14, 8), [x, roof[1] + 3.61, roof[2]])
}

function banner(batch: GeometryBatch, x: number, y: number, z: number) {
  const positions: number[] = [], uv: number[] = [], indices: number[] = []
  const point = (u: number, v: number, raise = 0): Point => {
    const sway = v * v * 0.14, edge = Math.abs(2 * u - 1)
    return [x + (u - 0.5) * 0.96 + sway, y - v * (3.47 - 0.55 * (1 - edge)),
      z + Math.sin(u * Math.PI * 6 + v * 3.1) * (0.033 + 0.065 * v) + 0.18 * v + raise]
  }
  for (let row = 0; row <= 13; row++) for (let column = 0; column <= 14; column++) {
    positions.push(...point(column / 14, row / 13))
    uv.push(column / 14, row / 13)
    const i = row * 15 + column
    if (row && column) indices.push(i - 16, i - 1, i - 15, i - 1, i, i - 15)
  }
  const fabric = new BufferGeometry()
  fabric.setAttribute('position', new Float32BufferAttribute(positions, 3))
  fabric.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  fabric.setIndex(indices)
  fabric.computeVertexNormals()
  batch.add('banner', fabric, [0, 0, 0])
  batch.rod('bronze', [x - 0.66, y + 0.043, z], [x + 0.66, y + 0.043, z], 0.036, 0.036, 10)
  for (const side of [-1, 1]) {
    const u = 0.5 + side * 0.416
    batch.curve('gold', Array.from({ length: 8 }, (_, i) => point(u, 0.07 + i * 0.117, 0.035)), 0.014, 14)
  }
  sigil(batch, x + 0.008, y - 1.12, z + 0.067, 0.245)
}

export function buildPalace(batch: GeometryBatch) {
  const random = makeRandom(704)
  batch.box('dark', [0, stairTop - 0.23, gateZ - 7.45], [41.5, 0.48, 16.3], 0.07)
  batch.box('masonry', [0, stairTop / 2, gateZ - 7.58], [40.8, stairTop, 15.8], 0.12)
  const portalWall = new Shape().moveTo(-6.7, stairTop).lineTo(-6.7, 21.5).lineTo(6.7, 21.5)
    .lineTo(6.7, stairTop).lineTo(3.13, stairTop).lineTo(3.13, spring)
  portalWall.absarc(0, spring, 3.13, 0, Math.PI, false)
  portalWall.lineTo(-3.13, stairTop).closePath()
  batch.add('masonry', new ExtrudeGeometry(portalWall, { depth: 6.1, bevelEnabled: false, curveSegments: 24 }), [0, 0, gateZ - 6.6])
  batch.box('weathered', [0, 19.9, gateZ - 0.98], [14.4, 0.8, 1.4], 0.09)
  batch.box('dark', [0, 18.95, gateZ - 0.9], [13.6, 0.34, 0.84], 0.06)
  batch.box('bevel', [0, 18.6, gateZ - 0.82], [13.8, 0.38, 1.02], 0.06)
  for (let course = 0; course < 23; course++) {
    const y = stairTop + 0.28 + course * 0.635
    const archRadius = y <= spring ? 4.74 : Math.sqrt(Math.max(0, 4.74 ** 2 - (y - spring) ** 2))
    for (let column = -4; column <= 4; column++) {
      const x = column * 1.35 + (course % 2 ? 0.11 : -0.4)
      if (Math.abs(x) - 0.7 < archRadius) continue
      const color = random() > 0.21 ? 'masonry' : 'weathered'
      batch.box(color, [x, y, gateZ - 0.47], [1.3 + random() * 0.042, 0.585, 0.21], 0.027)
    }
  }
  batch.box('soot', [0, 21.3, gateZ - 4.9], [4.6, 4.3, 4.6], 0.17)
  tower(batch, 0, 4.7, 24.9, gateZ - 6.0, 8.55)
  for (const side of [-1, 1]) {
    tower(batch, side * 7.55, 4.58, 19.5, gateZ - 0.31)
    tower(batch, side * 12.3, 4.3, 14.2, gateZ - 1.9)
    tower(batch, side * 17.1, 5.16, 11, gateZ - 3.8)
    batch.box('dark', [side * 20.3, 5.3, gateZ - 1.55], [2.1, 7.2, 6.7], 0.2)
    pillar(batch, side * 4.64, stairTop, gateZ + 0.64, 12.15, 0.52)
    pillar(batch, side * 5.9, stairTop, gateZ - 0.22, 13.4, 0.63)
    for (let row = 0; row < 26; row++) {
      const y = stairTop + 0.22 + 0.58 * row
      const width = 1.18 + random() * 0.49
      if (y < 13.3 && row < 9) continue
      batch.box(row % 5 ? 'weathered' : 'bevel', [side * (4.59 + random() * 0.16), y, gateZ - 0.36], [width, 0.38 + random() * 0.17, 0.56], 0.065)
    }
  }
  archCourse(batch, 0, gateZ + 0.28, 3.16, 0.29, spring, stairTop, 'gold')
  archCourse(batch, 0, gateZ + 0.25, 3.46, 0.67, spring, stairTop, 'weathered')
  archCourse(batch, 0, gateZ + 0.15, 4.14, 0.31, spring, stairTop, 'bevel')
  archCourse(batch, 0, gateZ + 0.06, 4.55, 0.18, spring, stairTop, 'bronze', 23)
  sigil(batch, 0, 14.6, gateZ + 0.35, 0.89)
  for (const side of [-1, 1]) {
    for (const y of [4.65, 6.41, 8.16, 9.93, 11.51]) {
      const x = side * 4.74
      const z = gateZ + 1.19
      batch.rod('gold', [x - 0.2, y, z], [x, y + 0.34, z], 0.023)
      batch.rod('gold', [x, y + 0.34, z], [x + 0.2, y, z], 0.023)
      batch.rod('bronze', [x - 0.2, y, z], [x, y - 0.34, z], 0.023)
      batch.rod('bronze', [x, y - 0.34, z], [x + 0.2, y, z], 0.023)
    }
  }
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.88
    batch.box('bevel', [x, 18.4, gateZ - 0.34], [0.25, 0.43, 0.32], 0.042)
    if (i % 2) sigil(batch, x, 17.77, gateZ - 0.41, 0.25)
  }
  for (const side of [-1, 1]) {
    const center = side * 7.54
    archFill(batch, 'basalt', center, gateZ + 0.35, 1.04, 4.24, 7.76)
    archCourse(batch, center, gateZ + 0.47, 1.03, 0.22, 7.76, 4.18, 'bevel', 13)
    archCourse(batch, center, gateZ + 0.51, 1.26, 0.12, 7.76, 4.05, 'bronze', 13)
    for (const h of [4.04, 4.24, 8.72, 13.96, 18.51]) {
      batch.box('bevel', [center, h, gateZ + 0.65], [2.93, 0.19, 0.61], 0.045)
      batch.box('gold', [center, h + 0.12, gateZ + 0.8], [2.65, 0.047, 0.43], 0.018)
    }
    sigil(batch, center, 6.28, gateZ + 0.67, 0.61)
    sigil(batch, center, 10.26, gateZ + 0.34, 0.68)
    banner(batch, side * 10.13, 11.83, gateZ + 0.48)
    for (const rank of [0, 1, 2]) {
      const h = 14.22 + rank * 0.43
      for (let i = 0; i < 7; i++) {
        const x = center + (i - 3) * 0.35
        batch.rod(rank === 1 ? 'bronze' : 'bevel', [x - 0.13, h, gateZ + 0.16],
          [x, h + 0.17, gateZ + 0.24], 0.034, 0.019, 5)
        batch.rod('bevel', [x, h + 0.17, gateZ + 0.24], [x + 0.13, h, gateZ + 0.16], 0.019, 0.034, 5)
      }
    }
  }
  for (const r of [1.13, 1.31]) batch.ring('bronze', [0, 14.6, gateZ + 0.38], r, 0.032, 48)
}

export function buildDoorLeaf(batch: GeometryBatch, side: number) {
  const radius = 3.03
  const seam = 0.021 * side
  const panel = new Shape().moveTo(seam, stairTop + 0.025).lineTo(side * radius, stairTop + 0.025).lineTo(side * radius, spring)
  for (let i = 1; i < 25; i++) {
    const angle = i / 24 * Math.PI / 2
    panel.lineTo(side * Math.max(0.021, radius * Math.cos(angle)), spring + radius * Math.sin(angle))
  }
  panel.closePath()
  batch.add('bronze', new ExtrudeGeometry(panel, {
    depth: 0.46, bevelThickness: 0.027, bevelSize: 0.02, bevelSegments: 1,
  }), [0, 0, gateZ - 0.051])
  for (let board = 0; board <= 7; board++) {
    const x = side * (board ? board * 0.397 : 0.097)
    const top = spring + Math.sqrt(2.94 ** 2 - x ** 2) - 0.17
    batch.box(board % 3 === 0 ? 'soot' : 'dark', [x, (top + stairTop) / 2, gateZ + 0.46], [board ? 0.355 : 0.15, top - stairTop - 0.19, 0.12], 0.035)
    batch.box('bronze', [x, (top + stairTop) / 2, gateZ + 0.55], [0.042, top - stairTop - 0.25, 0.073], 0.012)
  }
  for (const altitude of [3.35, 5.22, 8.1, 9.16]) {
    batch.box('bronze', [side * 1.51, altitude, gateZ + 0.63], [2.9, 0.16, 0.17], 0.036)
    for (let i = 0; i < 8; i++) {
      const x = side * (0.24 + i * 0.36)
      batch.rod('gold', [x, altitude, gateZ + 0.69], [x, altitude, gateZ + 0.76], 0.035, 0.027, 7)
    }
  }
  for (const altitude of [4.26, 6.66, 10.14]) {
    const x = side * 1.69
    const z = gateZ + 0.69
    for (const offset of [-0.71, 0.71]) {
      batch.rod('bronze', [x + offset, altitude - 0.63, z], [x + offset, altitude + 0.62, z], 0.032, 0.026)
      batch.rod('gold', [x + offset, altitude + 0.62, z], [x, altitude + 0.9, z], 0.022)
      batch.rod('gold', [x + offset, altitude - 0.63, z], [x, altitude - 0.87, z], 0.022)
    }
  }
}

export function buildVestibule(batch: GeometryBatch) {
  for (let row = 0; row < 10; row++) for (let column = -4; column <= 4; column++) {
    batch.box(row % 3 ? 'paving' : 'pavingLight', [column * 0.69, stairTop - 0.038, -11.89 - row * 0.64], [0.665, 0.115, 0.62], 0.034)
  }
  for (const side of [-1, 1]) {
    batch.box('masonry', [side * 3.25, 6.1, -15.3], [0.48, 7.16, 6.3], 0.04)
    for (const z of [-13.1, -15.35, -17.75]) {
      batch.box('bevel', [side * 3.03, 5.59, z], [0.21, 6.13, 0.39], 0.037)
      batch.box('gold', [side * 2.85, 4.68, z], [0.24, 0.47, 0.18], 0.042)
      batch.box('ember', [side * 2.72, 4.77, z], [0.049, 0.29, 0.072], 0.012)
    }
  }
  batch.box('dark', [0, 9.8, -15.1], [6.6, 0.51, 6.8], 0.085)
  archCourse(batch, 0, -18.42, 2.76, 0.57, 6.03, stairTop, 'bevel', 19)
  archCourse(batch, 0, -18.29, 2.73, 0.064, 6.03, stairTop, 'gold', 19)
  batch.box('masonry', [0, 9.31, -18.23], [6.6, 0.48, 0.61], 0.06)
}

export function buildApproach(batch: GeometryBatch) {
  const random = makeRandom(919)
  const paving = ['paving', 'pavingLight', 'pavingDark'] as const
  batch.box('dark', [0, -0.53, 12], [95, 0.91, 98], 0.18)
  for (let row = 0; row < 43; row++) {
    for (let column = -4; column <= 4; column++) {
      const x = column * 1.54 + (row % 2) * 0.23 - 0.11
      const z = row * 1.34 - 5.35
      const material = paving[Math.floor(random() * paving.length)]
      batch.box(material, [x, -0.115 + random() * 0.032, z], [1.48 - random() * 0.035, 0.22, 1.29 - random() * 0.05], 0.053)
    }
  }
  for (const [step, stair] of stairSurfaces.entries()) {
    const { top: height, z } = stair
    for (let segment = -5; segment <= 5; segment++) {
      batch.box(segment % 3 ? 'pavingLight' : 'weathered', [segment * 1.37, height / 2 - 0.08, z], [1.34, height + 0.16, stair.depth], 0.034)
    }
    if (step % 3 === 0) {
      for (const sign of [-1, 1]) {
        batch.box('bevel', [sign * 7.65, height + 0.17, z - 0.46], [0.88, 0.68, 1.6], 0.06)
        batch.box('bronze', [sign * 7.65, height + 0.49, z - 0.46], [0.98, 0.14, 1.72], 0.025)
      }
    }
  }
  for (const sign of [-1, 1]) {
    batch.box('weathered', [sign * 7.24, 0.016, 16.25], [0.59, 0.24, 43.7], 0.065)
    batch.box('bronze', [sign * 7.24, 0.152, 16.25], [0.16, 0.045, 43.5], 0.018)
    batch.box('bronze', [sign * 1.2, 0.022, 15.1], [0.052, 0.016, 40.8])
    batch.box('basalt', [sign * 1.53, 0.017, 15.1], [0.19, 0.017, 40.8])
    for (let i = 0; i < 21; i++) {
      const z = -4 + i * 1.7
      batch.rod('bronze', [sign * 1.44, 0.032, z - 0.16], [sign * 1.62, 0.032, z], 0.017, 0.017, 4)
      batch.rod('bronze', [sign * 1.62, 0.032, z], [sign * 1.44, 0.032, z + 0.16], 0.017, 0.017, 4)
    }
  }
  for (const { x, z, lit } of braziers) {
    batch.box('masonry', [x, 0.39, z], [1.02, 0.86, 0.91], 0.085)
    batch.box('bevel', [x, 0.85, z], [1.19, 0.18, 1.06], 0.051)
    if (lit) {
      batch.add('bronze', new CylinderGeometry(0.4, 0.24, 0.26, 12), [x, 1.05, z])
      batch.add('ember', new CylinderGeometry(0.31, 0.27, 0.05, 12), [x, 1.19, z])
    }
  }
}
