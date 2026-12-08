import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Quaternion, RingGeometry, Vector3 } from 'three'
import type { Essence } from '../content/essences'
import type { PalaceMaterial } from '../materials/palaceMaterials'
import { chamber, chamberColumns, chamberWalls, pedestals, wallSpan } from '../world/chamber'
import { stairTop } from '../world/courtyard'
import { pillar } from './architecture'
import { GeometryBatch } from './geometryBatch'
import type { Point } from './geometryBatch'

type Stroke = [number, number][]

const engravings: Record<Essence['symbol'], Stroke[]> = {
  Book: [
    [[0, -0.64], [-0.35, -0.48], [-0.83, -0.53], [-0.83, 0.58], [-0.38, 0.61], [0, 0.4], [0.38, 0.61], [0.83, 0.58], [0.83, -0.53], [0.35, -0.48], [0, -0.64], [0, 0.4]],
    [[-0.63, 0.26], [-0.32, 0.29], [-0.16, 0.2]], [[0.63, 0.26], [0.32, 0.29], [0.16, 0.2]],
  ],
  Cube: [
    [[0, 0.8], [0.71, 0.39], [0.71, -0.42], [0, -0.83], [-0.71, -0.42], [-0.71, 0.39], [0, 0.8]],
    [[-0.71, 0.39], [0, -0.02], [0.71, 0.39]], [[0, -0.02], [0, -0.83]],
  ],
  Hourglass: [
    [[-0.64, 0.72], [0.64, 0.72]], [[-0.64, -0.72], [0.64, -0.72]],
    [[-0.44, 0.72], [-0.39, 0.43], [0.39, -0.43], [0.44, -0.72]],
    [[0.44, 0.72], [0.39, 0.43], [-0.39, -0.43], [-0.44, -0.72]],
    [[-0.22, -0.52], [0, -0.34], [0.22, -0.52]],
  ],
  'Code brackets': [
    [[-0.42, 0.44], [-0.86, 0], [-0.42, -0.44]], [[0.42, 0.44], [0.86, 0], [0.42, -0.44]], [[0.24, 0.73], [-0.24, -0.73]],
  ],
  Trophy: [
    [[-0.44, 0.65], [0.44, 0.65], [0.38, 0.16], [0.22, -0.07], [0, -0.15], [-0.22, -0.07], [-0.38, 0.16], [-0.44, 0.65]],
    [[-0.46, 0.48], [-0.75, 0.48], [-0.69, 0.17], [-0.42, 0.03]], [[0.46, 0.48], [0.75, 0.48], [0.69, 0.17], [0.42, 0.03]],
    [[0, -0.15], [0, -0.59]], [[-0.44, -0.65], [0.44, -0.65]],
  ],
  Crown: [
    [[-0.82, 0.48], [-0.41, 0.13], [0, 0.69], [0.41, 0.13], [0.82, 0.48], [0.62, -0.49], [-0.62, -0.49], [-0.82, 0.48]],
    [[-0.62, -0.25], [0.62, -0.25]],
  ],
  Star: [Array.from({ length: 11 }, (_, i): [number, number] => {
    const radius = i % 2 ? 0.35 : 0.87
    const angle = i * Math.PI / 5
    return [Math.sin(angle) * radius, Math.cos(angle) * radius]
  })],
}

function engraving(batch: GeometryBatch, symbol: Essence['symbol'], material: PalaceMaterial, point: (x: number, y: number) => Point, width: number) {
  for (const stroke of engravings[symbol]) {
    for (let i = 1; i < stroke.length; i++) batch.rod(material, point(...stroke[i - 1]), point(...stroke[i]), width)
  }
}

function drum(batch: GeometryBatch, material: PalaceMaterial, top: number, bottom: number, height: number, y: number, z = 0, segments = 48) {
  batch.add(material, new CylinderGeometry(top, bottom, height, segments), [0, y, z])
}

function buildVault(batch: GeometryBatch) {
  const { radius, height, z } = chamber
  const point = (r: number, angle: number, offset = 0): Point =>
    [Math.sin(angle) * r, stairTop + height - 0.39 + 8.9 * Math.sqrt(Math.max(0, 1 - (r / radius) ** 2)) + offset,
      z + Math.cos(angle) * r]
  const sector = Math.PI / 12
  function panel(material: PalaceMaterial, inner: number, outer: number, a: number, b: number, offset: number) {
    const coords: number[] = [], uv: number[] = [], indices: number[] = []
    for (let row = 0; row < 4; row++) for (let step = 0; step < 5; step++) {
      coords.push(...point(inner + (outer - inner) * row / 3, a + (b - a) * step / 4, offset))
      uv.push(step / 4, row / 3)
      const index = row * 5 + step
      if (row && step) indices.push(index - 6, index - 5, index - 1, index - 5, index, index - 1)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(coords, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    batch.add(material, geometry, [0, 0, 0])
  }
  const courses = [2.65, 4.45, 6.72, 9.35, 12.1, 14.51, 16.35, radius]
  for (let i = 0; i < 24; i++) {
    const angle = i * sector
    for (let course = 0; course < courses.length - 1; course++) {
      const start = courses[course], end = courses[course + 1]
      panel('soot', start, end, angle, angle + sector, 0.19)
      panel('bevel', start + 0.02, end - 0.061, angle + 0.006, angle + sector - 0.006, 0)
      panel(course % 3 === 1 ? 'jade' : 'basalt', start + 0.11, end - 0.15, angle + 0.026, angle + sector - 0.026, -0.034)
    }
    if (i % 2 === 0) {
      const ribs = [2.65, 4.45, 6.72, 9.35, 12.1, 14.51, 16.35, 17.25].map((r) => point(r, angle, -0.18))
      batch.curve('bronze', ribs, 0.12, 16)
      batch.curve('bevel', ribs.map(([x, y, z]) => [x, y - 0.04, z]), 0.064, 16)
    }
  }
  for (const [r, thickness] of [[2.64, 0.14], [2.87, 0.074], [4.45, 0.046], [9.35, 0.05], [16.3, 0.054], [17.36, 0.15]]) {
    batch.ring(r < 3 ? 'gold' : 'bronze', [0, point(r, 0, -0.11)[1], z], r, thickness, 96, true)
  }
  for (let i = 0; i < 48; i++) {
    const a = i * Math.PI / 24
    batch.rod('gold', point(2.83, a, -0.16), point(3.12, a + 0.039, -0.18), 0.036, 0.02, 5)
  }
}

export function buildSacredChamber(batch: GeometryBatch, inscriptions: GeometryBatch) {
  const { height, radius, wallThickness, z } = chamber
  const y = stairTop
  drum(batch, 'basalt', radius + 0.5, radius + 0.5, 0.42, y - 0.21, z, 96)
  buildVault(batch)
  batch.box('pavingDark', [0, y - 0.1, -18.3], [5.69, 0.2, 2.5], 0.04)

  const axis = new Vector3(0, 1, 0)
  const floor = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)
  for (let sector = 0; sector < 42; sector++) {
    for (const [index, [inner, outer]] of [[3.76, 5.26], [5.34, 7.16], [7.28, 12.39], [12.79, 14.48], [14.91, 17.44]].entries()) {
      const angle = (sector + (index % 2) * 0.5) * Math.PI / 21
      const material = index === 1 || index === 3
        ? sector % 2 ? 'basalt' : 'jade'
        : sector % 7 === 0 ? 'pavingLight' : sector % 3 === 0 ? 'paving' : 'pavingDark'
      batch.add(material, new RingGeometry(inner, outer, 5, 1, angle + 0.002, Math.PI / 21 - 0.004),
        [0, y + 0.013, z], floor)
    }
  }
  for (const { index, angle, x, z: wallZ } of chamberWalls) {
    const tangent = Math.cos(angle), normal = Math.sin(angle)
    const rotation = new Quaternion().setFromAxisAngle(axis, angle)
    const point = (along: number, up: number, inward: number): Point =>
      [x + tangent * along - normal * inward, y + up, wallZ - normal * along - tangent * inward]
    batch.add('dark', new BoxGeometry(wallSpan + 0.09, height, wallThickness), point(0, height / 2, 0), rotation)
    for (const [up, thickness, material] of [[0.2, 0.4, 'masonry'], [1.12, 0.12, 'bronze'], [5.95, 0.22, 'bevel'], [10.95, 0.24, 'masonry'], [11.66, 0.17, 'gold']] as const) {
      batch.add(material, new BoxGeometry(wallSpan + 0.03, thickness, 0.23), point(0, up, 0.42), rotation)
    }
    batch.add('masonry', new BoxGeometry(1.18, 3.7, 0.11), point(0, 3.25, 0.42), rotation)
    batch.add(index % 2 ? 'soot' : 'jade', new BoxGeometry(0.92, 3.13, 0.13), point(0, 3.25, 0.45), rotation)
    for (const side of [-1, 1]) {
      batch.rod('bronze', point(side * 0.44, 1.7, 0.543), point(side * 0.44, 4.82, 0.543), 0.038, 0.03)
      batch.rod('bevel', point(side * 0.56, 6.1, 0.47), point(side * 0.56, 10.95, 0.47), 0.06, 0.065)
    }
    if (index % 2 === 0) {
      const arch = (a: number) => point(Math.cos(a) * 0.86, 7.49 + Math.sin(a) * 1.06, 0.45)
      for (let i = 0; i < 12; i++) batch.rod('bevel', arch(Math.PI * i / 12), arch(Math.PI * (i + 1) / 12), 0.066)
      for (const side of [-0.86, 0.86]) batch.rod('bevel', point(side, 6.1, 0.45), point(side, 7.49, 0.45), 0.066)
      batch.rod('bronze', point(0, 6.35, 0.49), point(0, 7.59, 0.49), 0.036)
    }
    if (index % 4 === 2) {
      batch.add('bronze', new BoxGeometry(0.32, 0.6, 0.33), point(0, 4.4, 0.59), rotation)
      batch.add('ember', new BoxGeometry(0.095, 0.44, 0.14), point(0, 4.47, 0.79), rotation)
      batch.add('gold', new CylinderGeometry(0.21, 0.12, 0.12, 10), point(0, 4.24, 0.75))
      for (const side of [-1, 1]) batch.rod('bronze', point(side * 0.125, 4.23, 0.83),
        point(side * 0.095, 4.82, 0.84), 0.018, 0.019, 5)
    } else if (index % 2 === 0) {
      const diamond = [point(0, 3.82, 0.54), point(0.29, 3.45, 0.56), point(0, 3.09, 0.54), point(-0.29, 3.45, 0.56)]
      for (let i = 0; i < 4; i++) batch.rod('gold', diamond[i], diamond[(i + 1) % 4], 0.019, 0.019, 4)
    }
  }
  for (const column of chamberColumns) {
    pillar(batch, column.x, y, column.z, 11.88, column.radius / 1.5, true)
    for (const h of [1.31, 10.31, 11.24]) batch.ring('bronze', [column.x, y + h, column.z], 0.51, 0.036, 24, true)
  }

  for (const r of [3.44, 3.7, 5.3, 7.2, 12.45, 12.7, 14.55, 14.85]) {
    inscriptions.ring('gold', [0, y + 0.021, z], r, r === 7.2 ? 0.018 : 0.025, 112, true)
  }
  const onFloor = (r: number, angle: number): Point => [Math.sin(angle) * r, y + 0.028, z + Math.cos(angle) * r]
  for (let i = 0; i < 84; i++) {
    const a = i * Math.PI / 42
    inscriptions.rod('gold', onFloor(13.0, a), onFloor(14.19, a + 0.022), 0.016)
    inscriptions.rod('gold', onFloor(13.18, a + 0.038), onFloor(13.6, a + 0.027), 0.016)
    if (i % 3 === 0) inscriptions.rod('gold', onFloor(5.34, a), onFloor(6.09, a + 0.035), 0.02)
  }
  for (const { angle, approach } of pedestals) {
    inscriptions.ring('gold', [approach.x, y + 0.027, approach.z], 0.59, 0.025, 32, true)
    inscriptions.rod('gold', onFloor(7.2, angle), onFloor(8.01, angle), 0.029)
  }
}

export function buildPedestal(batch: GeometryBatch) {
  drum(batch, 'dark', 1.12, 1.18, 0.25, 0.125)
  drum(batch, 'bevel', 0.97, 1.11, 0.19, 0.345)
  drum(batch, 'jade', 0.72, 0.93, 0.94, 0.91)
  drum(batch, 'dark', 1.04, 0.72, 0.32, 1.53)
  drum(batch, 'bevel', 0.96, 1.04, 0.15, 1.755)
  batch.ring('gold', [0, 0.29, 0], 1.11, 0.026, 44, true)
  batch.ring('bronze', [0, 0.49, 0], 0.93, 0.035, 44, true)
  batch.ring('gold', [0, 1.71, 0], 1.02, 0.03, 44, true)
  batch.ring('bronze', [0, 1.834, 0], 0.86, 0.024, 48, true)
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8
    const point = (r: number, y: number): Point => [Math.sin(angle) * r, y, Math.cos(angle) * r]
    batch.rod('bronze', point(0.909, 0.55), point(0.746, 1.22), 0.033)
    batch.rod('gold', point(0.7, 1.851), point(0.807, 1.851), 0.015)
    batch.rod('gold', point(1.05, 0.37), point(1.011, 0.423), 0.013)
    const inlay = (r: number, h: number, offset: number): Point =>
      [Math.sin(angle + offset) * r, h, Math.cos(angle + offset) * r]
    batch.rod('gold', inlay(0.805, 1.02, 0.04), inlay(0.851, 0.84, 0.15), 0.011, 0.016, 5)
    batch.rod('bronze', inlay(0.851, 0.84, 0.15), inlay(0.88, 0.7, 0.04), 0.016, 0.012, 5)
  }
  drum(batch, 'bronze', 0.48, 0.73, 0.12, 1.88)
  batch.ring('gold', [0, 1.947, 0], 0.39, 0.022, 36, true)
  batch.box('soot', [0, 1.01, 0.836], [0.77, 0.77, 0.12], 0.046)
  batch.ring('bronze', [0, 1.01, 0.908], 0.35, 0.021, 25)
  for (const y of [0.69, 1.33]) for (const x of [-0.32, 0.32]) {
    batch.add('gold', new BoxGeometry(0.048, 0.048, 0.02), [x, y, 0.91])
  }
}

export function buildPedestalGlyph(batch: GeometryBatch, symbol: Essence['symbol']) {
  engraving(batch, symbol, 'gold', (x, y) => [x * 0.31, 1.01 + y * 0.31, 0.913], 0.022)
}

export function buildDormantAltar(batch: GeometryBatch) {
  const y = stairTop, z = chamber.z
  drum(batch, 'dark', 2.91, 3.01, 0.23, y + 0.115, z, 72)
  drum(batch, 'bevel', 2.62, 2.91, 0.25, y + 0.355, z, 72)
  drum(batch, 'jade', 2.36, 2.61, 0.67, y + 0.815, z, 72)
  drum(batch, 'bevel', 2.57, 2.36, 0.28, y + 1.29, z, 72)
  drum(batch, 'soot', 2.43, 2.57, 0.15, y + 1.505, z, 72)
  drum(batch, 'bronze', 0.87, 1.14, 0.18, y + 1.65, z)
  drum(batch, 'soot', 0.32, 0.74, 0.53, y + 1.99, z, 8)
  for (const [radius, h] of [[2.75, 0.37], [2.41, 1.37], [2.14, 1.59], [1.11, 1.69], [0.74, 1.73]]) {
    batch.ring('bronze', [0, y + h, z], radius, 0.03, 56, true)
  }
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18
    const at = (r: number, h: number, offset = 0): Point => [Math.sin(a + offset) * r, y + h, z + Math.cos(a + offset) * r]
    batch.rod('bronze', at(2.64, 0.49), at(2.4, 1.18), 0.036, 0.025, 5)
    batch.rod('gold', at(2.48, 1.02), at(2.52, 0.82, 0.046), 0.018, 0.017, 5)
    batch.rod('gold', at(2.52, 0.82, 0.046), at(2.58, 0.66), 0.017, 0.018, 5)
  }
}

export function buildAltarSymbol(batch: GeometryBatch, { angle, essence }: typeof pedestals[number]) {
  const point = (u: number, v: number): Point =>
    [Math.sin(angle) * (1.62 + v) + Math.cos(angle) * u, stairTop + 1.597,
      chamber.z + Math.cos(angle) * (1.62 + v) - Math.sin(angle) * u]
  batch.ring('bronze', point(0, 0), 0.34, 0.016, 22, true)
  engraving(batch, essence.symbol, 'bronze', (x, y) => point(x * 0.29, y * 0.29), 0.022)
}
