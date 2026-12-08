import { useCallback, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, Color, Group, Mesh, OctahedronGeometry, Quaternion, TorusGeometry, Vector3 } from 'three'
import type { BufferGeometry, MeshBasicMaterial } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Essence } from '../content/essences'
import { lightVeilFragment, lightVeilVertex } from '../shaders/atmosphere'
import { orbLighting, orbNoise, orbVaryings } from '../shaders/sacredOrb'
import { makeRandom } from '../utils/random'

const up = new Vector3(0, 1, 0)

export function createOrbBand() {
  const parts: BufferGeometry[] = []
  function addRing(radius: number, thickness: number, divisions: number, arc: number, start: number) {
    const ring = new TorusGeometry(radius, thickness, 5, divisions, arc)
    parts.push(ring.toNonIndexed().rotateZ(start))
    ring.dispose()
  }
  addRing(0.88, 0.011, 52, Math.PI * 2, 0)
  addRing(0.947, 0.006, 56, Math.PI * 2, 0)
  for (let i = 0; i < 4; i++) {
    const start = i * Math.PI / 2
    const point = start + 0.81
    addRing(0.934, 0.014, 8, 0.49, start + 0.12)
    parts.push(new OctahedronGeometry(0.053).scale(0.69, 1.4, 0.69).rotateZ(point)
      .translate(Math.cos(point) * 0.932, Math.sin(point) * 0.932, 0))
  }
  for (let i = 0; i < 24; i++) {
    const angle = i * Math.PI / 12
    addRing(i % 3 ? 0.913 : 0.924, i % 3 ? 0.009 : 0.015, 3, 0.065, angle)
  }
  const band = mergeGeometries(parts)
  for (const part of parts) part.dispose()
  if (!band) throw new Error('Unable to build the orb band')
  return band
}

export function SacredOrb({ essence, angle, still, band }: { essence: Essence; angle: number; still: boolean; band: BufferGeometry }) {
  const halo = useRef<Mesh>(null)
  const rings = useRef<Group>(null)
  const bands = useRef<Group>(null)
  const phase = useMemo(() => ({ value: angle * 1.8 }), [angle])
  const sparks = useMemo(() => {
    const random = makeRandom(2390)
    const points = new Float32Array(33 * 3)
    for (let i = 0; i < points.length; i += 3) {
      const a = random() * Math.PI * 2
      const radius = 0.57 + random() ** 0.8 * 0.49
      points.set([Math.cos(a) * radius, (random() - 0.5) * 0.52, Math.sin(a) * radius], i)
    }
    return new BufferAttribute(points, 3)
  }, [])
  const inverseFacing = useMemo(() => new Quaternion().setFromAxisAngle(up, -angle - Math.PI), [angle])
  const glow = useMemo(() => ({ color: { value: new Color(essence.color) }, strength: { value: 0.43 } }), [essence.color])
  const shade = useCallback<MeshBasicMaterial['onBeforeCompile']>((shader) => {
    shader.uniforms.orbPhase = phase
    shader.vertexShader = orbVaryings + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vOrbSurface = position;
      vOrbNormal = mat3(modelViewMatrix) * normal;
      vOrbView = -mvPosition.xyz;
    `)
    shader.fragmentShader = 'uniform float orbPhase;\n' + orbVaryings + orbNoise + shader.fragmentShader.replace(
      '#include <color_fragment>', '#include <color_fragment>\n' + orbLighting,
    )
  }, [phase])

  useFrame(({ camera, clock }) => {
    const time = still ? 0 : clock.elapsedTime
    phase.value = angle * 1.8 + time * 0.78
    halo.current?.quaternion.copy(inverseFacing).multiply(camera.quaternion)
    if (rings.current) rings.current.rotation.set(0, angle + time * 0.32, 0.23 + Math.sin(time * 0.27 + angle) * 0.24)
    if (bands.current) bands.current.rotation.z = time * -0.15
  })

  return (
    <>
      <mesh ref={halo} renderOrder={2}>
        <planeGeometry args={[2.72, 2.72]} />
        <shaderMaterial vertexShader={lightVeilVertex} fragmentShader={lightVeilFragment} uniforms={glow}
          blending={AdditiveBlending} depthWrite={false} transparent />
      </mesh>
      <mesh name={`orb-${essence.id}`}>
        <sphereGeometry args={[0.51, 40, 28]} />
        <meshBasicMaterial color={essence.color} toneMapped={false} onBeforeCompile={shade} />
      </mesh>
      <group ref={rings}>
        <points>
          <bufferGeometry><primitive attach="attributes-position" object={sparks} /></bufferGeometry>
          <pointsMaterial color={essence.color} size={0.024} opacity={0.76} transparent blending={AdditiveBlending} depthWrite={false} />
        </points>
        <mesh rotation={[Math.PI * 0.51, 0.17, 0]}>
          <torusGeometry args={[0.732, 0.019, 6, 52]} />
          <meshBasicMaterial color={essence.color} toneMapped={false} />
        </mesh>
        <group rotation={[0.73, -0.54, 0.56]}>
          <group ref={bands}>
            <mesh>
              <primitive attach="geometry" object={band} />
              <meshStandardMaterial color="#eeb66c" emissive="#a45b29" emissiveIntensity={0.42} metalness={0.61} roughness={0.33} />
            </mesh>
          </group>
        </group>
        <mesh position={[0.72, 0.04, 0]}>
          <octahedronGeometry args={[0.084]} />
          <meshBasicMaterial color={essence.color} toneMapped={false} />
        </mesh>
      </group>
    </>
  )
}
