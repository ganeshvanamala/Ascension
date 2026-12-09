import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending, BufferAttribute, Color, DoubleSide, Group, Mesh, MeshBasicMaterial,
  PointLight, ShaderMaterial, Sprite, SpriteMaterial,
} from 'three'
import type { BufferGeometry } from 'three'
import type { createPalaceMaterials } from '../materials/palaceMaterials'
import { buildAltarSymbol, buildDormantAltar, buildPedestal, buildPedestalGlyph, buildSacredChamber } from '../models/chamberArt'
import { GeometryBatch } from '../models/geometryBatch'
import { lightVeilFragment, lightVeilVertex, templeShaftFragment } from '../shaders/atmosphere'
import { journey } from '../state/journey'
import { gateIsOpen } from '../state/persistence'
import { makeRandom } from '../utils/random'
import { chamber, pedestals } from '../world/chamber'
import { stairTop } from '../world/courtyard'
import type { Exploration } from '../world/exploration'
import { damp } from '../world/playerMotor'
import { createOrbBand, SacredOrb } from './SacredOrb'
import { ClaimEnergy } from './ClaimEnergy'
import { AscensionEffects } from './AscensionEffects'
import { ascensionFrame } from '../world/ascension'
import { createOrbName } from '../models/orbName'
import { awakeningCue } from '../world/awakening'
import type { EssenceId } from '../content/essences'

type Palette = ReturnType<typeof createPalaceMaterials>['materials']
type Pedestal = typeof pedestals[number]

const dormantGold = new Color('#513724')
const revealedGold = new Color('#ffbe5b')

function ease(from: number, to: number, progress: number) {
  const t = Math.min(1, Math.max(0, (progress - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

function revealProgress(exploration: Exploration) {
  if (journey.getState().chamberRevealed) return 1
  return exploration.state.sequence === 'chamber-reveal' ? exploration.state.sequenceProgress : 0
}

function essenceLit(id: EssenceId, exploration: Exploration) {
  const { claimedOrbIds, activeEssence, sequence } = journey.getState()
  return claimedOrbIds.includes(id) && (activeEssence !== id || sequence !== 'essence-claim' ||
    exploration.state.sequenceProgress >= awakeningCue)
}

function createChamberArt(palette: Palette) {
  const stone = new GeometryBatch()
  const inscriptions = new GeometryBatch()
  const base = new GeometryBatch()
  const gold = new MeshBasicMaterial({ color: dormantGold, toneMapped: false })
  buildSacredChamber(stone, inscriptions)
  buildDormantAltar(stone)
  buildPedestal(base)
  const building = stone.build(palette)
  const lines = inscriptions.build({ ...palette, gold })
  const pedestalBase = base.build(palette)
  const orbBand = createOrbBand()
  const altar = pedestals.map((pedestal) => {
    const batch = new GeometryBatch()
    const bronze = palette.bronze.clone()
    bronze.emissive.set(pedestal.essence.color)
    bronze.emissiveIntensity = 0
    buildAltarSymbol(batch, pedestal)
    const symbol = batch.build({ ...palette, bronze })
    symbol.name = `altar-${pedestal.essence.id}`
    return { id: pedestal.essence.id, bronze, symbol }
  })
  const glyphs = pedestals.map(({ essence }) => {
    const batch = new GeometryBatch()
    buildPedestalGlyph(batch, essence.symbol)
    return batch.build(palette)
  })
  return {
    building, lines, gold, glyphs, pedestalBase, orbBand, altar,
    dispose() {
      for (const { bronze } of altar) bronze.dispose()
      for (const group of [building, lines, pedestalBase, ...glyphs, ...altar.map(({ symbol }) => symbol)]) {
        group.traverse((child) => { if (child instanceof Mesh) child.geometry.dispose() })
      }
      gold.dispose()
      orbBand.dispose()
    },
  }
}

function SacredPedestal({ pedestal, index, base, glyph, band, exploration, reduced, still }: {
  pedestal: Pedestal; index: number; base: Group; glyph: Group; band: BufferGeometry; exploration: Exploration; reduced: boolean; still: boolean
}) {
  const stone = useRef<Group>(null)
  const orb = useRef<Group>(null)
  const label = useRef<Sprite>(null)
  const labelInk = useRef<SpriteMaterial>(null)
  const completed = useRef<Mesh>(null)
  const halo = useRef<ShaderMaterial>(null)
  const highlight = useRef(0)
  const { x, z, angle, essence } = pedestal
  const model = useMemo(() => base.clone(), [base])
  const lettering = useMemo(() => createOrbName(essence), [essence])
  useEffect(() => () => lettering.dispose(), [lettering])
  const uniforms = useMemo(() => ({ color: { value: new Color(essence.color) }, strength: { value: 0 } }), [essence.color])

  useFrame(({ clock, camera }, dt) => {
    const progress = revealProgress(exploration)
    const stagger = index * 0.027
    const settled = Number(progress >= 0.53)
    const rise = reduced ? settled : ease(0.28 + stagger, 0.64 + stagger, progress)
    const light = reduced ? settled : ease(0.55 + stagger, 0.78 + stagger, progress)
    const t = still ? 0 : clock.elapsedTime
    const near = exploration.state.interaction === essence.id
    const acquired = essenceLit(essence.id, exploration)
    highlight.current = still ? Number(near) : damp(highlight.current, Number(near), 8, dt)
    if (stone.current) {
      stone.current.visible = rise > 0
      stone.current.position.y = -1.9 * (1 - rise)
    }
    if (orb.current) {
      orb.current.visible = light > 0
      orb.current.position.y = 2.91 + Math.sin(t * 1.17 + index) * 0.13 + highlight.current * 0.08
      orb.current.scale.setScalar(light * (acquired ? 0.84 : 1) * (1 + highlight.current * 0.075))
    }
    if (label.current && labelInk.current) {
      const range = Math.hypot(x - camera.position.x, stairTop + 4.02 - camera.position.y, z - camera.position.z)
      const { sequence, activeEssence } = journey.getState()
      const focus = sequence === 'essence-claim' && activeEssence !== essence.id ? 0.35 : 1
      const width = Math.max(1.47, Math.min(3.8, range * 0.22))
      label.current.scale.set(width, width * 0.25, 1)
      label.current.position.y = (orb.current?.position.y ?? 2.91) + 1.18
      labelInk.current.opacity = ease(0.34, 0.9, light) * ease(0.75, 1.9, range) *
        (1 - 0.35 * ease(18, 37, range)) * focus
      label.current.visible = labelInk.current.opacity > 0.015
    }
    if (completed.current) completed.current.visible = acquired
    if (halo.current) halo.current.uniforms.strength.value = light * (0.24 + highlight.current * 0.23)
  })

  return (
    <group position={[x, stairTop, z]} rotation-y={angle + Math.PI} name={`pedestal-${essence.id}`}>
      <group ref={stone} name={`stone-${essence.id}`} visible={false}>
        <primitive object={model} dispose={null} />
        <primitive object={glyph} dispose={null} />
        <mesh position-y={1.837} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.61, 0.012, 5, 42]} />
          <meshBasicMaterial color={essence.color} toneMapped={false} />
        </mesh>
        <mesh ref={completed} name={`acquired-${essence.id}`} visible={false} position-y={1.862} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.73, 0.034, 6, 40]} />
          <meshBasicMaterial color="#ffe2a3" toneMapped={false} />
        </mesh>
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.058} renderOrder={3}>
        <planeGeometry args={[4.5, 4.5]} />
        <shaderMaterial ref={halo} vertexShader={lightVeilVertex} fragmentShader={lightVeilFragment}
          uniforms={uniforms} blending={AdditiveBlending} depthWrite={false} transparent />
      </mesh>
      <group ref={orb} visible={false}>
        <SacredOrb essence={essence} angle={angle} still={still} band={band} />
      </group>
      <sprite ref={label} name={`orb-name-${essence.id}`} scale={[3.45, 0.8625, 1]} renderOrder={4} visible={false}>
        <spriteMaterial ref={labelInk} map={lettering} depthWrite={false} toneMapped={false} transparent />
      </sprite>
    </group>
  )
}

function ChamberMist({ still }: { still: boolean }) {
  const drift = useRef<Group>(null)
  const dust = useMemo(() => {
    const random = makeRandom(2897)
    const points = new Float32Array(102 * 3)
    for (let i = 0; i < points.length; i += 3) {
      const radius = Math.sqrt(random()) * 15
      const angle = random() * Math.PI * 2
      points.set([Math.sin(angle) * radius, 0.43 + random() ** 1.7 * 9, Math.cos(angle) * radius], i)
    }
    return new BufferAttribute(points, 3)
  }, [])
  const haze = useMemo(() => ({ color: { value: new Color('#e6aa66') }, strength: { value: 0.13 } }), [])
  useFrame(({ clock }) => {
    if (!still && drift.current) drift.current.rotation.y = clock.elapsedTime * 0.016
  })
  return (
    <group ref={drift} position={[0, stairTop, chamber.z]}>
      <points>
        <bufferGeometry><primitive attach="attributes-position" object={dust} /></bufferGeometry>
        <pointsMaterial color="#ffcf8c" size={0.046} transparent opacity={0.49} depthWrite={false} blending={AdditiveBlending} />
      </points>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 7.8, 0.84, side * 5]} rotation-y={side * 0.94} renderOrder={1}>
          <planeGeometry args={[14, 2.45]} />
          <shaderMaterial vertexShader={lightVeilVertex} fragmentShader={lightVeilFragment} uniforms={haze}
            transparent depthWrite={false} blending={AdditiveBlending} side={DoubleSide} />
        </mesh>
      ))}
    </group>
  )
}

export function SacredChamber({ palette, exploration, reduced, low }: { palette: Palette; exploration: Exploration; reduced: boolean; low: boolean }) {
  const art = useMemo(() => createChamberArt(palette), [palette])
  const chamberGroup = useRef<Group>(null)
  const chamberLight = useRef<PointLight>(null)
  const orbLight = useRef<PointLight>(null)
  const skylight = useMemo(() => ({ color: { value: new Color('#ffce89') }, strength: { value: 0 } }), [])
  useEffect(() => art.dispose, [art])
  useFrame(() => {
    const progress = revealProgress(exploration)
    const { checkpoint, sequence, ascended, claimedOrbIds } = journey.getState()
    if (chamberGroup.current) chamberGroup.current.visible = gateIsOpen(checkpoint) && exploration.player.position.z < -10.5
    const fullyCharged = claimedOrbIds.length === pedestals.length
    const final = sequence === 'ascension' ? ascensionFrame(exploration.state.sequenceProgress, reduced) : null
    art.gold.color.copy(dormantGold).lerp(revealedGold, ease(0.1, 0.46, progress))
    if (fullyCharged) art.gold.color.multiplyScalar(1.22 + (final?.reveal ?? Number(ascended)) * 0.42)
    skylight.strength.value = (0.07 + 0.21 * ease(0.02, 0.65, progress)) * (1 + (final?.reveal ?? 0) * 0.6)
    for (const { id, bronze } of art.altar) bronze.emissiveIntensity = essenceLit(id, exploration) ? 1.9 : 0
    if (chamberLight.current) {
      const intensity = 23 + 360 * ease(0.02, 0.42, progress)
      chamberLight.current.intensity = final ? intensity * (1 - final.gather * 0.7 + final.reveal * 0.38) : intensity + (ascended ? 126 : 0)
    }
    if (orbLight.current && progress > 0.54) {
      const player = exploration.player.position
      let nearest: Pedestal | undefined
      let range = 7
      for (const pedestal of pedestals) {
        const distance = Math.hypot(pedestal.x - player.x, pedestal.z - player.z)
        if (distance < range) {
          range = distance
          nearest = pedestal
        }
      }
      if (nearest) {
        orbLight.current.color.set(nearest.essence.color)
        orbLight.current.position.set(nearest.x, stairTop + 2.55, nearest.z)
      }
      orbLight.current.intensity = 15 * (1 - ease(2.4, 7, range)) * ease(0.53, 0.92, progress)
    } else if (orbLight.current) orbLight.current.intensity = 0
  })
  return (
    <group ref={chamberGroup} name="sacred-chamber" visible={false}>
      <pointLight ref={chamberLight} position={[0, stairTop + 7.2, chamber.z + 1.3]} color="#ffa54f" intensity={23} distance={23} decay={2} />
      <pointLight ref={orbLight} intensity={0} distance={6} decay={2} />
      <pointLight position={[0, stairTop + 17.7, chamber.z]} color="#becdfd" intensity={255} distance={23} decay={2} />
      <pointLight position={[-9.3, stairTop + 4.1, chamber.z - 6.7]} color="#ffbd77" intensity={38} distance={12} decay={2} />
      {!low && <pointLight position={[9.4, stairTop + 3.7, chamber.z - 3.2]} color="#87a8e3" intensity={34} distance={12} decay={2} />}
      <group position={[0, stairTop, chamber.z]} rotation-z={0.103}>
        {[0, Math.PI / 3, Math.PI * 2 / 3].map((angle) => (
          <mesh key={angle} position-y={10.98} rotation-y={angle} renderOrder={2}>
            <planeGeometry args={[11, 19.8]} />
            <shaderMaterial vertexShader={lightVeilVertex} fragmentShader={templeShaftFragment} uniforms={skylight}
              transparent side={DoubleSide} blending={AdditiveBlending} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <primitive object={art.building} dispose={null} />
      <primitive object={art.lines} dispose={null} />
      {art.altar.map(({ id, symbol }) => <primitive key={id} object={symbol} dispose={null} />)}
      {pedestals.map((pedestal, index) => (
        <SacredPedestal key={pedestal.essence.id} pedestal={pedestal} index={index} exploration={exploration}
          reduced={reduced} still={reduced || low} base={art.pedestalBase} glyph={art.glyphs[index]} band={art.orbBand} />
      ))}
      <ChamberMist still={reduced || low} />
      <ClaimEnergy exploration={exploration} reduced={reduced} />
      <AscensionEffects exploration={exploration} reduced={reduced} />
    </group>
  )
}
