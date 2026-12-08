import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry,
  Group, Matrix4, Mesh, Quaternion, Shape, TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import type { Material } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { PalaceMaterial } from '../materials/palaceMaterials'

export type Point = readonly [number, number, number]
const up = new Vector3(0, 1, 0)

export class GeometryBatch {
  private parts = new Map<PalaceMaterial, BufferGeometry[]>()

  add(material: PalaceMaterial, geometry: BufferGeometry, position: Point, rotation?: Quaternion, scale?: Point) {
    geometry.applyMatrix4(new Matrix4().compose(
      new Vector3(...position), rotation ?? new Quaternion(), new Vector3(...(scale ?? [1, 1, 1])),
    ))
    const flat = geometry.index ? geometry.toNonIndexed() : geometry
    if (flat !== geometry) geometry.dispose()
    const parts = this.parts.get(material) ?? []
    parts.push(flat)
    this.parts.set(material, parts)
  }

  box(material: PalaceMaterial, position: Point, size: Point, bevel = 0) {
    if (!bevel) {
      this.add(material, new BoxGeometry(...size), position)
      return
    }
    const [width, height, depth] = size
    const edge = Math.min(bevel, width * 0.22, height * 0.22, depth * 0.22)
    const x = width / 2 - edge
    const y = height / 2 - edge
    const shape = new Shape().moveTo(-x, -y).lineTo(x, -y).lineTo(x, y).lineTo(-x, y).closePath()
    const geometry = new ExtrudeGeometry(shape, { depth: depth - 2 * edge, bevelSize: edge, bevelThickness: edge, bevelSegments: 1, steps: 1 })
    geometry.translate(0, 0, -depth / 2 + edge)
    this.add(material, geometry, position)
  }

  rod(material: PalaceMaterial, from: Point, to: Point, radius: number, endRadius = radius, sides = 6) {
    const direction = new Vector3(...to).sub(new Vector3(...from))
    const midpoint = new Vector3(...from).addScaledVector(direction, 0.5)
    const rotation = new Quaternion().setFromUnitVectors(up, direction.clone().normalize())
    this.add(material, new CylinderGeometry(endRadius, radius, direction.length(), sides, 1), [midpoint.x, midpoint.y, midpoint.z], rotation)
  }

  ring(material: PalaceMaterial, position: Point, radius: number, profile: number, sides = 48, horizontal = false) {
    const rotation = horizontal ? new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2) : undefined
    this.add(material, new TorusGeometry(radius, profile, 5, sides), position, rotation)
  }

  curve(material: PalaceMaterial, points: Point[], radius: number, segments = 22) {
    const curve = new CatmullRomCurve3(points.map((point) => new Vector3(...point)))
    this.add(material, new TubeGeometry(curve, segments, radius, 5, false), [0, 0, 0])
  }

  build(materials: Record<PalaceMaterial, Material>) {
    const group = new Group()
    for (const [name, parts] of this.parts) {
      const merged = mergeGeometries(parts)
      parts.forEach((part) => part.dispose())
      if (!merged) throw new Error(`Unable to build palace geometry for ${name}`)
      const mesh = new Mesh(merged, materials[name])
      mesh.name = name
      group.add(mesh)
    }
    this.parts.clear()
    return group
  }
}
