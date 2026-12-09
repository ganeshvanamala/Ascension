import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, DoubleSide, Group, PointLight, ShaderMaterial, Vector3 } from 'three'
import { journey } from '../state/journey'
import { ascensionDuration, ascensionFrame } from '../world/ascension'
import { easeBetween } from '../world/awakening'
import { chamber, pedestals } from '../world/chamber'
import { stairTop } from '../world/courtyard'
import type { Exploration } from '../world/exploration'

const streamVertex = /* glsl */ `
  uniform vec3 source;
  uniform vec3 destination;
  uniform float travelStart;
  uniform float travelEnd;
  uniform float spin;
  uniform float phase;
  varying vec2 ribbon;

  vec3 ribbonPoint(float t) {
    vec3 path = mix(source, destination, t);
    vec2 delta = destination.xz - source.xz;
    vec2 across = normalize(vec2(delta.y + 0.001, -delta.x));
    float arch = sin(t * 3.14159);
    path.xz += across * arch * (0.8 + 0.24 * sin(t * 10.5 - spin + phase));
    path.y += arch * (0.85 + 0.29 * sin(t * 8.0 - spin + phase));
    return path;
  }

  void main() {
    ribbon = uv;
    float t = mix(travelStart, travelEnd, uv.x);
    vec3 p = ribbonPoint(t);
    vec3 tangent = ribbonPoint(t + 0.004) - p;
    vec3 side = normalize(cross(tangent, cameraPosition - p));
    float taper = 0.21 + 0.79 * sin(uv.x * 3.14159);
    vec3 world = p + side * (uv.y - 0.5) * 0.26 * taper;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`

const streamFragment = /* glsl */ `
  uniform vec3 tint;
  uniform float strength;
  uniform float spin;
  uniform float phase;
  varying vec2 ribbon;
  void main() {
    float across = abs(ribbon.y * 2.0 - 1.0);
    float throat = exp(-25.0 * across * across);
    float mist = exp(-4.0 * across * across) * (1.0 - smoothstep(0.58, 1.0, across));
    float wave = 0.54 + 0.46 * sin(ribbon.x * 22.0 - spin * 3.8 + phase);
    float ends = smoothstep(0.0, 0.17, ribbon.x) * (1.0 - smoothstep(0.83, 1.0, ribbon.x));
    gl_FragColor = vec4(mix(tint, vec3(1.0, 0.91, 0.76), throat * 0.57),
      (mist * 0.37 + throat * (0.28 + wave * 0.32)) * strength * ends);
    #include <colorspace_fragment>
  }
`

export function AscensionEffects({ exploration, reduced }: { exploration: Exploration; reduced: boolean }) {
  const streams = useRef<(ShaderMaterial | null)[]>([])
  const trails = useRef<Group>(null)
  const rings = useRef<Group>(null)
  const altar = useRef<Group>(null)
  const lamp = useRef<PointLight>(null)
  const playerLamp = useRef<PointLight>(null)
  const uniforms = useMemo(() => pedestals.map(({ essence, x, z }, index) => ({
    tint: { value: new Color(essence.color) }, source: { value: new Vector3(x, stairTop + 2.92, z) },
    destination: { value: new Vector3() }, travelStart: { value: 0 }, travelEnd: { value: 0 },
    spin: { value: 0 }, strength: { value: 0 }, phase: { value: index * 0.81 },
  })), [])

  useFrame(({ clock }) => {
    const { claimedOrbIds, ascended, sequence } = journey.getState()
    const { pose } = exploration.player
    const ready = claimedOrbIds.length === pedestals.length
    const playing = sequence === 'ascension'
    const progress = exploration.state.sequenceProgress
    const charge = exploration.state.altarCharge
    const frame = ascensionFrame(progress, reduced)
    const time = reduced ? 0 : playing ? progress * ascensionDuration / 1000 : clock.elapsedTime
    if (altar.current) {
      altar.current.visible = ready
      altar.current.rotation.y = !reduced && (playing || charge < 1) ? time * 0.22 : 0
    }
    if (lamp.current) lamp.current.intensity = ready ? 107 + (playing ? 167 * Math.max(frame.gather, frame.reveal) : charge * 33) : 0
    if (rings.current) {
      rings.current.visible = playing && frame.halo > 0.015
      rings.current.position.set(pose.x, pose.y + 1.11 + frame.lift, pose.z)
      rings.current.rotation.set(time * 0.24, time * 0.41, time * 0.17)
      rings.current.scale.setScalar(0.45 + frame.halo * 0.72)
    }
    if (playerLamp.current) {
      playerLamp.current.position.set(pose.x + 0.16, pose.y + 1.65 + frame.lift, pose.z + 0.21)
      playerLamp.current.intensity = playing ? 30 * frame.gather + 19 * frame.reveal : 0
    }
    const energetic = !reduced && ready && (playing || (!ascended && charge < 1))
    if (trails.current) trails.current.visible = energetic
    if (!energetic) return
    const p = playing ? progress : charge
    streams.current.forEach((material, index) => {
      if (!material) return
      const offset = index * 0.013
      const head = easeBetween(0.04 + offset, playing ? 0.42 + offset : 0.63 + offset, p)
      const tail = Math.min(head, easeBetween(0.34 + offset, playing ? 0.78 + offset : 0.93 + offset, p))
      material.uniforms.travelStart.value = tail
      material.uniforms.travelEnd.value = Math.max(head, tail + 0.001)
      material.uniforms.spin.value = time * 2.1
      material.uniforms.strength.value = Math.min(1, (head - tail) * 6)
      if (playing) material.uniforms.destination.value.set(pose.x, pose.y + 1.45 + frame.lift, pose.z)
      else material.uniforms.destination.value.set(0, stairTop + 2.22, chamber.z)
    })
  })

  return <>
    <group ref={trails} visible={false} name="altar-energy">
      {uniforms.map((values, index) => <mesh key={pedestals[index].essence.id} frustumCulled={false} renderOrder={3}>
        <planeGeometry args={[1, 1, 42, 1]} />
        <shaderMaterial ref={(material) => { streams.current[index] = material }} uniforms={values}
          vertexShader={streamVertex} fragmentShader={streamFragment} side={DoubleSide}
          blending={AdditiveBlending} depthWrite={false} transparent />
      </mesh>)}
    </group>
    <group ref={altar} visible={false} position={[0, stairTop + 1.6, chamber.z]} name="altar-aura">
      <mesh position-y={0.24} rotation-x={Math.PI / 2}><torusGeometry args={[0.91, 0.027, 7, 48]} /><meshBasicMaterial color="#ffda8b" toneMapped={false} /></mesh>
      <mesh position-y={0.42} rotation-x={Math.PI / 2}><torusGeometry args={[0.61, 0.018, 5, 42]} /><meshBasicMaterial color="#ffe5b2" toneMapped={false} /></mesh>
      <mesh position-y={0.73}><octahedronGeometry args={[0.35]} /><meshBasicMaterial color="#e4a74d" transparent opacity={0.39} toneMapped={false} /></mesh>
      <mesh position-y={0.73}><octahedronGeometry args={[0.206]} /><meshBasicMaterial color="#ffe6b3" toneMapped={false} /></mesh>
    </group>
    <group ref={rings} visible={false}>
      {[0, 1, 2].map((ring) => <mesh key={ring} rotation={[ring * Math.PI / 3 + 0.13, ring * 0.92, 0.36]}>
        <torusGeometry args={[1.27 - ring * 0.14, ring ? 0.013 : 0.023, 6, 64]} />
        <meshBasicMaterial color={ring === 1 ? '#ffc979' : '#ffe6b5'} opacity={0.75} transparent depthWrite={false} toneMapped={false} />
      </mesh>)}
      {pedestals.map(({ angle, essence }) => <mesh key={essence.id} position={[Math.sin(angle) * 1.12, Math.cos(angle * 2) * 0.44, Math.cos(angle) * 1.12]}>
        <octahedronGeometry args={[0.112]} /><meshBasicMaterial color={essence.color} toneMapped={false} />
      </mesh>)}
    </group>
    <pointLight ref={lamp} position={[0, stairTop + 3.1, chamber.z]} color="#ffc071" intensity={0} distance={18} decay={2} />
    <pointLight ref={playerLamp} color="#ffcb7b" intensity={0} distance={5} decay={2} />
  </>
}
