import { ExtrudeGeometry, Mesh, MeshStandardMaterial, OctahedronGeometry, Shape, SphereGeometry } from 'three'
import type { Group } from 'three'
import { essences } from '../content/essences'
import type { EssenceId } from '../content/essences'
import type { createPalaceMaterials } from '../materials/palaceMaterials'
import { sculptedLoft } from './figures'
import { GeometryBatch } from './geometryBatch'
import type { Point } from './geometryBatch'

type Palette = ReturnType<typeof createPalaceMaterials>['materials']
type Outline = readonly (readonly [number, number])[]

function plate(batch: GeometryBatch, outline: Outline, z: number, depth: number, accent = true) {
  const shape = new Shape().moveTo(...outline[0])
  for (const [x, y] of outline.slice(1)) shape.lineTo(x, y)
  shape.closePath()
  batch.add(accent ? 'gold' : 'bronze', new ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: 0.011, bevelSize: 0.012, bevelSegments: 2, steps: 1,
  }), [0, 0, z])
  const edge = (p: readonly [number, number]): Point => [p[0], p[1], z - 0.012]
  outline.forEach((point, i) => batch.rod('glow', edge(point), edge(outline[(i + 1) % outline.length]), 0.006, 0.006, 5))
}

export function buildMasterArmor(palette: Palette) {
  const gold = palette.gold.clone()
  gold.color.set('#ebbb65')
  gold.emissive.set('#b47427')
  gold.emissiveIntensity = 0.18
  const bronze = palette.bronze.clone()
  bronze.color.set('#795a42')
  bronze.emissive.set('#6c3a1b')
  bronze.emissiveIntensity = 0.10
  const glow = new MeshStandardMaterial({ color: '#ffe0a1', emissive: '#ffb64c', emissiveIntensity: 0.64, metalness: 0.38, roughness: 0.33 })
  const colors = new Map(essences.map(({ id, color }) => [id, new MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: 0.83, roughness: 0.32, metalness: 0.30,
  })]))
  const paletteWithGold = { ...palette, gold, bronze, glow }
  const core = new OctahedronGeometry(1)
  const groups: Group[] = []
  const animatedMaterials = [gold, bronze, glow, ...colors.values()]
  let previous = -1

  function jewel(group: Group, id: EssenceId, position: Point, width: number, height = width) {
    const mesh = new Mesh(core, colors.get(id))
    mesh.position.set(...position)
    mesh.scale.set(width, height, width * 0.53)
    group.add(mesh)
  }

  function finish(batch: GeometryBatch) {
    const group = batch.build(paletteWithGold)
    groups.push(group)
    return group
  }

  const cuirass = new GeometryBatch()
  cuirass.add('bronze', sculptedLoft([
    [0.903, 0, 0.010, 0.195, 0.138], [1.05, 0, 0.004, 0.187, 0.151], [1.22, 0, 0.008, 0.211, 0.154],
    [1.42, 0, 0.005, 0.269, 0.164], [1.56, 0, 0.016, 0.269, 0.148], [1.64, 0, 0.021, 0.155, 0.108],
  ], 24, 0.03), [0, 0, 0])
  plate(cuirass, [[-0.24, 1.53], [-0.15, 1.63], [0, 1.56], [0.15, 1.63], [0.24, 1.53], [0.177, 1.29], [0, 1.18], [-0.177, 1.29]], -0.193, 0.055)
  plate(cuirass, [[0, 1.56], [0.081, 1.45], [0, 1.25], [-0.081, 1.45]], -0.217, 0.032, false)
  for (const side of [-1, 1]) {
    const point = (x: number, y: number, z: number): Point => [side * x, y, z]
    cuirass.add('gold', new SphereGeometry(1, 14, 10), point(0.292, 1.562, 0.018), undefined, [0.166, 0.119, 0.168])
    for (let i = 0; i < 3; i++) {
      const y = 1.56 - i * 0.089
      const x = 0.295 + i * 0.021
      cuirass.curve(i % 2 ? 'bronze' : 'gold', [point(x - 0.106, y, -0.095), point(x + 0.01, y + 0.07, -0.15),
        point(x + 0.129, y - 0.022, -0.015), point(x + 0.052, y - 0.04, 0.15)], 0.024, 12)
    }
    const flank: Outline = [[side * 0.042, 1.01], [side * 0.183, 1.10], [side * 0.244, 0.88], [side * 0.179, 0.71], [side * 0.085, 0.87]]
    plate(cuirass, flank, -0.164, 0.038, false)
    for (let band = 0; band < 4; band++) {
      const y = 1.14 + band * 0.036
      cuirass.rod('glow', point(0.109, y, -0.155), point(0.186, y + 0.038, -0.13), 0.006)
    }
    for (let ridge = 0; ridge < 3; ridge++) {
      const y = 1.398 + ridge * 0.047
      cuirass.curve(ridge === 1 ? 'glow' : 'bronze', [point(0.055, y - 0.073, -0.207),
        point(0.109, y - 0.018, -0.217), point(0.171, y - 0.023, -0.213),
        point(0.203, y + 0.019, -0.206)], 0.0075, 10)
    }
  }
  cuirass.ring('bronze', [0, 1.455, 0.271], 0.149, 0.012, 38)
  cuirass.ring('gold', [0, 1.455, 0.28], 0.115, 0.008, 35)
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7
    const at = (r: number): Point => [Math.sin(a) * r, 1.455 + Math.cos(a) * r, 0.285]
    cuirass.rod('glow', at(0.109), at(0.137), 0.007, 0.008, 5)
  }
  plate(cuirass, [[0, 1.145], [0.096, 1.042], [0, 0.943], [-0.096, 1.042]], -0.201, 0.045)
  plate(cuirass, [[0, 1.01], [0.108, 0.927], [0.077, 0.748], [0, 0.686], [-0.077, 0.748], [-0.108, 0.927]], -0.168, 0.038)
  cuirass.curve('gold', [[-0.127, 1.824, -0.075], [-0.119, 1.958, -0.054], [0, 2.012, -0.075], [0.119, 1.958, -0.054], [0.127, 1.824, -0.075]], 0.012, 23)
  const body = finish(cuirass)
  body.name = 'master-armor'
  jewel(body, 'projects', [0, 1.438, -0.231], 0.044, 0.067)
  jewel(body, 'education', [0, 2.008, -0.085], 0.025, 0.039)
  jewel(body, 'achievements', [0, 1.044, -0.219], 0.044)
  jewel(body, 'vision', [0, 1.455, 0.293], 0.041, 0.067)

  const vambraces = [-1, 1].map((sign) => {
    const batch = new GeometryBatch()
    const y = -0.16
    batch.add('bronze', sculptedLoft([
      [-0.318, 0, 0, 0.047, 0.052], [-0.251, 0, 0, 0.064, 0.062], [-0.116, 0, 0, 0.069, 0.071], [0.02, 0, 0, 0.075, 0.071],
    ], 16), [0, 0, 0])
    plate(batch, [[0, 0.025], [0.063, -0.069], [0.048, -0.236], [0, -0.327], [-0.048, -0.236], [-0.063, -0.069]], -0.066, 0.023)
    batch.ring('gold', [0, -0.27, 0], 0.062, 0.01, 17, true)
    batch.ring('gold', [0, -0.321, -0.011], 0.046, 0.008, 17, true)
    const guard = finish(batch)
    jewel(guard, sign < 0 ? 'technical-skills' : 'experience', [0, y, -0.085], 0.025, 0.06)
    return guard
  })

  const greaves = [-1, 1].map((sign) => {
    const batch = new GeometryBatch()
    plate(batch, [[0, 0.057], [0.083, -0.025], [0.064, -0.263], [0.036, -0.413], [-0.036, -0.413], [-0.064, -0.263], [-0.083, -0.025]], -0.071, 0.032)
    plate(batch, [[0, -0.015], [0.064, -0.097], [0, -0.161], [-0.065, -0.097]], -0.089, 0.030, false)
    batch.ring('bronze', [0, -0.31, 0.007], 0.059, 0.016, 17, true)
    plate(batch, [[-0.061, -0.428], [0.058, -0.428], [0.067, -0.502], [-0.066, -0.502]], -0.143, 0.055)
    const guard = finish(batch)
    jewel(guard, sign < 0 ? 'leadership' : 'education', [0, -0.242, -0.092], 0.022, 0.094)
    return guard
  })

  return {
    body, vambraces, greaves,
    reveal(amount: number) {
      if (amount === previous) return
      previous = amount
      for (const group of groups) group.visible = amount > 0.015
      for (const material of animatedMaterials) {
        material.opacity = amount
        const translucent = amount < 0.99
        if (material.transparent !== translucent) {
          material.transparent = translucent
          material.depthWrite = !translucent
          material.needsUpdate = true
        }
      }
    },
    dispose() {
      for (const group of groups) group.traverse((object) => { if (object instanceof Mesh && object.geometry !== core) object.geometry.dispose() })
      core.dispose()
      for (const material of animatedMaterials) material.dispose()
    },
  }
}
