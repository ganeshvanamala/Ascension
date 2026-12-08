import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, CubicBezierCurve3, DoubleSide,
  DynamicDrawUsage, Group, PointLight, ShaderMaterial, Vector3,
} from 'three'
import { energyRibbonFragment, energyRibbonVertex, energySparkFragment, energySparkVertex } from '../shaders/claimEnergy'
import { journey } from '../state/journey'
import { awakeningRegions, easeBetween } from '../world/awakening'
import { pedestals } from '../world/chamber'
import { stairTop } from '../world/courtyard'
import type { Exploration } from '../world/exploration'
import { makeRandom } from '../utils/random'

const up = new Vector3(0, 1, 0)
const strandWidths = [0.25, 0.075, 0.043]
const segments = 38
const particleCount = 96

function createEnergy() {
  const vertices = strandWidths.length * (segments + 1) * 2
  const ribbon = new BufferGeometry()
  const positions = new BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(DynamicDrawUsage)
  const texCoords = new Float32Array(vertices * 2)
  const indices: number[] = []
  for (let strand = 0; strand < strandWidths.length; strand++) {
    for (let i = 0; i <= segments; i++) {
      const pair = (strand * (segments + 1) + i) * 2
      texCoords.set([i / segments, 0, i / segments, 1], pair * 2)
      if (i < segments) indices.push(pair, pair + 1, pair + 2, pair + 1, pair + 3, pair + 2)
    }
  }
  ribbon.setAttribute('position', positions)
  ribbon.setAttribute('uv', new BufferAttribute(texCoords, 2))
  ribbon.setIndex(indices)
  const random = makeRandom(2715)
  const particles = Array.from({ length: particleCount }, () => ({
    start: random(), speed: 0.4 + random() * 0.66, angle: random() * Math.PI * 2, radius: 0.07 + random() * 0.25,
  }))
  return {
    ribbon, positions, particles,
    sparkPositions: new BufferAttribute(new Float32Array(particleCount * 3), 3).setUsage(DynamicDrawUsage),
    sparkSize: new BufferAttribute(new Float32Array(particleCount), 1).setUsage(DynamicDrawUsage),
    sparkOpacity: new BufferAttribute(new Float32Array(particleCount), 1).setUsage(DynamicDrawUsage),
    curve: new CubicBezierCurve3(new Vector3(), new Vector3(), new Vector3(), new Vector3()),
    center: new Vector3(), ahead: new Vector3(), view: new Vector3(), edge: new Vector3(), lateral: new Vector3(),
    uniforms: { tint: { value: new Color() }, strength: { value: 0 }, flowTime: { value: 0 }, pixelScale: { value: 1 } },
  }
}

export function ClaimEnergy({ exploration, reduced }: { exploration: Exploration; reduced: boolean }) {
  const group = useRef<Group>(null)
  const light = useRef<PointLight>(null)
  const ribbonInk = useRef<ShaderMaterial>(null)
  const sparkInk = useRef<ShaderMaterial>(null)
  const effect = useMemo(createEnergy, [])
  useEffect(() => () => effect.ribbon.dispose(), [effect])

  useFrame(({ camera, scene, gl }) => {
    if (!group.current) return
    const { sequence, sequenceProgress: progress } = exploration.state
    const active = journey.getState().activeEssence
    const pedestal = sequence === 'essence-claim' && active && pedestals.find(({ essence }) => essence.id === active)
    group.current.visible = Boolean(pedestal && !reduced && progress > 0.035 && progress < 0.94)
    if (!pedestal || !group.current.visible) {
      if (light.current) light.current.intensity = 0
      return
    }

    const { pose } = exploration.player
    const { curve, center, ahead, view, edge, lateral, positions, particles, sparkPositions, sparkSize, sparkOpacity, uniforms } = effect
    const { v0: source, v1: first, v2: second, v3: destination } = curve
    const orb = scene.getObjectByName(`orb-${pedestal.essence.id}`)
    if (orb) orb.getWorldPosition(source)
    else source.set(pedestal.x, stairTop + 2.91, pedestal.z)
    const [x, y, z] = awakeningRegions[pedestal.essence.id].target
    destination.set(x, y, z).applyAxisAngle(up, pose.yaw)
    destination.x += pose.x
    destination.y += pose.y
    destination.z += pose.z
    lateral.set(source.z - destination.z, 0, destination.x - source.x).normalize()
    first.copy(source).lerp(destination, 0.29).addScaledVector(lateral, 0.44)
    first.y += 0.8
    second.copy(source).lerp(destination, 0.77).addScaledVector(lateral, -0.32)
    second.y += 0.68

    const head = easeBetween(0.13, 0.61, progress)
    const tail = Math.min(head, easeBetween(0.46, 0.92, progress))
    const trailLength = head - tail
    const time = progress * 5.1
    for (const [strand, radius] of strandWidths.entries()) {
      for (let i = 0; i <= segments; i++) {
        const s = i / segments
        const t = tail + trailLength * s
        curve.getPoint(t, center)
        curve.getPoint(t > 0.993 ? t - 0.007 : t + 0.007, ahead)
        view.copy(camera.position).sub(center)
        edge.copy(ahead).sub(center)
        if (t > 0.993) edge.negate()
        edge.cross(view).normalize()
        const drift = strand === 0 ? 0.045 : 0.12 + strand * 0.07
        const wander = t * 10.4 - time * (3.5 + strand * 0.8) + strand * 2.1
        const arc = Math.sin(Math.PI * t)
        center.addScaledVector(lateral, arc * Math.sin(wander) * drift)
        center.y += Math.cos(wander * 1.13) * arc * drift * 0.58
        const taper = 0.09 + Math.sin(Math.PI * s) ** 0.62 * (0.48 + 0.52 * Math.sin(Math.PI * t))
        const width = radius * taper * (0.81 + Math.sin(t * 19 - time * 10) * 0.15)
        const pair = (strand * (segments + 1) + i) * 2
        positions.setXYZ(pair, center.x - edge.x * width, center.y - edge.y * width, center.z - edge.z * width)
        positions.setXYZ(pair + 1, center.x + edge.x * width, center.y + edge.y * width, center.z + edge.z * width)
      }
    }

    const charge = easeBetween(0.04, 0.17, progress) * (1 - easeBetween(0.18, 0.43, progress))
    const arrival = easeBetween(0.53, 0.67, progress) * (1 - easeBetween(0.7, 0.925, progress))
    for (const [i, particle] of particles.entries()) {
      const age = (particle.start + time * particle.speed) % 1
      const twist = particle.angle + time * (0.8 + particle.speed)
      let opacity = 0
      if (i < 20) {
        const radius = particle.radius * (1.94 - age * 1.33)
        center.copy(source).addScaledVector(lateral, Math.cos(twist) * radius)
        center.y += Math.sin(twist) * radius
        opacity = charge
      } else if (i > 76) {
        const radius = particle.radius * (0.3 + 0.94 * age)
        center.copy(destination).addScaledVector(lateral, Math.cos(twist) * radius)
        center.y += Math.sin(twist) * radius + age * 0.19
        opacity = arrival * (1 - age)
      } else {
        const t = tail + trailLength * age
        curve.getPoint(t, center)
        const drift = particle.radius * Math.sin(t * Math.PI)
        center.addScaledVector(lateral, Math.cos(twist) * drift)
        center.y += Math.sin(twist) * drift + age * 0.029
        opacity = Math.min(trailLength * 5, 1) * Math.sin(Math.PI * age)
      }
      sparkPositions.setXYZ(i, center.x, center.y, center.z)
      sparkSize.setX(i, 0.052 + particle.speed ** 2 * 0.065)
      sparkOpacity.setX(i, opacity * (0.54 + particle.start * 0.46))
    }
    uniforms.tint.value.set(pedestal.essence.color)
    if (ribbonInk.current) {
      ribbonInk.current.uniforms.strength.value = Math.min(1, trailLength * 6)
      ribbonInk.current.uniforms.flowTime.value = time
    }
    if (sparkInk.current) sparkInk.current.uniforms.pixelScale.value = gl.getPixelRatio()
    if (light.current) {
      light.current.position.copy(charge > arrival ? source : destination)
      light.current.color.copy(uniforms.tint.value)
      light.current.intensity = charge * 5 + arrival * 8
    }
    for (const attribute of [positions, sparkPositions, sparkSize, sparkOpacity]) attribute.needsUpdate = true
  })

  return <><group ref={group} visible={false} name="essence-stream">
    <mesh frustumCulled={false} renderOrder={2}>
      <primitive attach="geometry" object={effect.ribbon} />
      <shaderMaterial ref={ribbonInk} vertexShader={energyRibbonVertex} fragmentShader={energyRibbonFragment} uniforms={effect.uniforms}
        side={DoubleSide} blending={AdditiveBlending} transparent depthWrite={false} />
    </mesh>
    <points frustumCulled={false} renderOrder={3}>
      <bufferGeometry>
        <primitive attach="attributes-position" object={effect.sparkPositions} />
        <primitive attach="attributes-sparkSize" object={effect.sparkSize} />
        <primitive attach="attributes-sparkOpacity" object={effect.sparkOpacity} />
      </bufferGeometry>
      <shaderMaterial ref={sparkInk} vertexShader={energySparkVertex} fragmentShader={energySparkFragment} uniforms={effect.uniforms}
        blending={AdditiveBlending} transparent depthWrite={false} />
    </points>
  </group>
    <pointLight ref={light} distance={3.3} decay={2} intensity={0} />
  </>
}
