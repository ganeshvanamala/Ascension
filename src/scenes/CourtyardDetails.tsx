import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending, BufferAttribute, Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Mesh,
  Object3D, PlaneGeometry, ShaderMaterial,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { createPalaceMaterials } from '../materials/palaceMaterials'
import { buildCourtyardArt } from '../models/courtyardArt'
import { GeometryBatch } from '../models/geometryBatch'
import { lightVeilFragment, lightVeilVertex } from '../shaders/atmosphere'
import { makeRandom } from '../utils/random'
import { groundAt } from '../world/collision'
import { braziers, brokenColumns, courtyardRocks, sentinels, votiveSite } from '../world/courtyard'
import type { Exploration } from '../world/exploration'

type Palette = ReturnType<typeof createPalaceMaterials>['materials']

const flameVertex = `
  uniform float pixelScale;
  varying float phase;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    phase = position.x * 0.71 + position.z * 0.4;
    gl_PointSize = clamp(pixelScale / max(-view.z, 0.4), 4.0, 95.0);
    gl_Position = projectionMatrix * view;
  }
`

const flameFragment = `
  uniform float time;
  varying float phase;
  void main() {
    vec2 uv = vec2(gl_PointCoord.x - 0.5, 1.0 - gl_PointCoord.y);
    float wave = sin(time * 6.4 + phase) * 0.075 + sin(time * 9.3 - phase) * 0.031;
    float h = uv.y * (1.12 + 0.1 * sin(time * 5.7 + phase));
    float width = 0.29 * max(0.11, 1.0 - h);
    float edge = abs(uv.x - h * h * wave) / width;
    float shape = (1.0 - smoothstep(0.26, 1.0, edge)) * smoothstep(0.01, 0.2, h) * (1.0 - smoothstep(0.54, 0.86, h));
    float core = exp(-edge * edge * 4.0) * (1.0 - smoothstep(0.36, 0.77, h));
    gl_FragColor = vec4(mix(vec3(0.94, 0.26, 0.035), vec3(1.0, 0.76, 0.34), core), shape * 0.94);
    #include <colorspace_fragment>
  }
`

function BrazierFlames({ reduced }: { reduced: boolean }) {
  const material = useRef<ShaderMaterial>(null)
  const flamePositions = useMemo(() => {
    const values = braziers.filter((brazier) => brazier.lit).flatMap(({ x, z }) => [x, 1.56, z])
    return new BufferAttribute(new Float32Array(values), 3)
  }, [])
  const uniforms = useMemo(() => ({ time: { value: 0 }, pixelScale: { value: 275 } }), [])
  useFrame(({ clock, size, gl }) => {
    if (!material.current) return
    material.current.uniforms.time.value = reduced ? 0 : clock.elapsedTime
    material.current.uniforms.pixelScale.value = size.height * gl.getPixelRatio() * 0.62
  })
  return <points frustumCulled={false} renderOrder={2}>
    <bufferGeometry><primitive attach="attributes-position" object={flamePositions} /></bufferGeometry>
    <shaderMaterial ref={material} vertexShader={flameVertex} fragmentShader={flameFragment}
      uniforms={uniforms} transparent depthWrite={false} blending={AdditiveBlending} />
  </points>
}

function Debris({ material }: { material: Palette['weathered'] }) {
  const fragments = useRef<InstancedMesh>(null)
  const count = 160
  useLayoutEffect(() => {
    const mesh = fragments.current
    if (!mesh) return
    const random = makeRandom(170)
    const form = new Object3D()
    const color = new Color()
    for (let index = 0; index < count; index++) {
      const x = (index % 2 ? 1 : -1) * (9.9 + random() * 10.5)
      const z = -8.9 + random() * 42.3
      const width = 0.13 + random() * 0.26
      form.position.set(x, 0.018, z)
      form.scale.set(width, width * 0.31, width * 0.65)
      form.rotation.set(random() * 0.41, random() * 6.28, random() * 0.48)
      form.updateMatrix()
      mesh.setMatrixAt(index, form.matrix)
      mesh.setColorAt(index, color.setHSL(0.069, 0.09, 0.68 + random() * 0.28))
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [])
  return <instancedMesh ref={fragments} args={[undefined, undefined, count]} material={material} frustumCulled={false} receiveShadow>
    <icosahedronGeometry args={[1, 0]} />
  </instancedMesh>
}

function StoneContactShadows() {
  const geometry = useMemo(() => {
    const patches = [
      ...sentinels.map(({ x, z, scale }) => [x, z, 3.75 * scale, 3.38 * scale]),
      ...courtyardRocks.map(({ x, z, scale }) => [x, z, 2.65 * scale, 2.58 * scale]),
      ...brokenColumns.map(({ x, z, radius }) => [x, z, 4.9 * radius, 4.9 * radius]),
      [votiveSite.x, votiveSite.z, votiveSite.width * 1.8, votiveSite.depth * 1.8],
    ].map(([x, z, width, depth]) => new PlaneGeometry(width, depth).rotateX(-Math.PI / 2).translate(x, groundAt(x, z) + 0.018, z))
    const merged = mergeGeometries(patches)
    patches.forEach((patch) => patch.dispose())
    return merged
  }, [])
  const uniforms = useMemo(() => ({ color: { value: new Color('#130d13') }, strength: { value: 0.67 } }), [])
  useEffect(() => () => geometry?.dispose(), [geometry])
  return geometry && <mesh geometry={geometry} renderOrder={1}>
    <shaderMaterial vertexShader={lightVeilVertex} fragmentShader={lightVeilFragment} uniforms={uniforms} transparent depthWrite={false} />
  </mesh>
}

export function CourtyardDetails({ palette, reduced }: { palette: Palette; reduced: boolean }) {
  const geometry = useMemo(() => {
    const batch = new GeometryBatch()
    buildCourtyardArt(batch)
    const group = batch.build(palette)
    for (const object of group.children) object.receiveShadow = true
    return group
  }, [palette])
  const haze = useMemo(() => ({ color: { value: new Color('#b2987e') }, strength: { value: 0.1 } }), [])
  useEffect(() => () => {
    geometry.traverse((object) => { if (object instanceof Mesh) object.geometry.dispose() })
  }, [geometry])
  return (
    <>
      <primitive object={geometry} dispose={null} />
      <Debris material={palette.weathered} />
      <StoneContactShadows />
      <BrazierFlames reduced={reduced} />
      {[-1, 1].map((side) => <mesh key={side} position={[side * 18, 0.53, 21]} rotation-y={side * 0.58} renderOrder={3}>
        <planeGeometry args={[12, 1.3]} />
        <shaderMaterial vertexShader={lightVeilVertex} fragmentShader={lightVeilFragment} uniforms={haze}
          side={DoubleSide} transparent depthWrite={false} blending={AdditiveBlending} />
      </mesh>)}
    </>
  )
}

const maxArrows = 66
const arrowShape = [-0.265, 0.093, 0, -0.17, 0, -0.05, -0.265, 0.093, 0, -0.05, -0.265, 0.21,
  0, -0.17, 0.265, 0.093, 0.265, 0.21, 0, -0.17, 0.265, 0.21, 0, -0.05]

export function FollowingTrail({ exploration }: { exploration: Exploration }) {
  const buffer = useMemo(() => new BufferAttribute(new Float32Array(maxArrows * 36), 3).setUsage(DynamicDrawUsage), [])
  const mesh = useRef<Mesh>(null)
  const last = useRef(-1)
  useFrame(() => {
    if (!mesh.current || last.current === exploration.state.trailVersion) return
    last.current = exploration.state.trailVersion
    const path = exploration.state.route
    let vertex = 0
    let offset = 1.12
    for (let segment = 1; segment < path.length && vertex < buffer.count; segment++) {
      const start = path[segment - 1]
      const end = path[segment]
      const length = Math.hypot(end.x - start.x, end.z - start.z)
      if (length < 0.01) continue
      const fx = (end.x - start.x) / length
      const fz = (end.z - start.z) / length
      for (; offset < length && vertex < buffer.count; offset += 0.77) {
        const x = start.x + fx * offset
        const z = start.z + fz * offset
        const height = groundAt(x, z)
        for (let index = 0; index < arrowShape.length; index += 2) {
          const right = arrowShape[index], back = arrowShape[index + 1]
          const px = x - fz * right - fx * back
          const pz = z + fx * right - fz * back
          buffer.setXYZ(vertex++, px, Math.max(height, groundAt(px, pz)) + 0.045, pz)
        }
      }
      offset -= length
    }
    buffer.needsUpdate = true
    mesh.current.geometry.setDrawRange(0, vertex)
  })
  return <mesh ref={mesh} frustumCulled={false}>
    <bufferGeometry><primitive attach="attributes-position" object={buffer} /></bufferGeometry>
    <meshBasicMaterial side={DoubleSide} color="#ffcb76" transparent opacity={0.89} blending={AdditiveBlending} depthWrite={false} />
  </mesh>
}
