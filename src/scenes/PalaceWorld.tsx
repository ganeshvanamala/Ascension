import { memo, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, Vector3,
} from 'three'
import { buildApproach, buildPalace } from '../models/architecture'
import { buildSentinel } from '../models/figures'
import { GeometryBatch } from '../models/geometryBatch'
import type { Point } from '../models/geometryBatch'
import { buildFlank, buildTerrain, buildValley, falls } from '../models/terrain'
import { createPalaceMaterials } from '../materials/palaceMaterials'
import { lightVeilFragment, lightVeilVertex, skyFragment, skyVertex, waterfallFragment } from '../shaders/atmosphere'
import { makeRandom } from '../utils/random'
import { sentinels, stairTop } from '../world/courtyard'
import type { Exploration } from '../world/exploration'
import { LearnerAvatar } from './LearnerAvatar'
import { CourtyardDetails, FollowingTrail } from './CourtyardDetails'
import { ColliderDebug } from './ColliderDebug'
import { AncientGuardian } from './AncientGuardian'
import { PalaceGate } from './PalaceGate'
import { SacredChamber } from './SacredChamber'
import { journey } from '../state/journey'
import { gateIsOpen } from '../state/persistence'
import { altarApproach, insideChamber } from '../world/chamber'
import { essences } from '../content/essences'
import { useStore } from 'zustand'
import { realmUi } from '../features/realm/realmUi'
import { RealmKeyEffect, RealmVisitors } from './RealmVisitors'

const markerPosition: Point = [-3.72, 6.13, -9.06]

function createEnvironment() {
  const palette = createPalaceMaterials()
  const landscape = new GeometryBatch()
  const architecture = new GeometryBatch()
  const approach = new GeometryBatch()
  const nearChamber = new GeometryBatch()
  buildTerrain(landscape, nearChamber)
  buildValley(landscape)
  buildApproach(approach)
  buildPalace(architecture)
  const mountains = landscape.build(palette.materials)
  const facade = architecture.build(palette.materials)
  const pavement = approach.build(palette.materials)
  const chamberBackdrop = nearChamber.build(palette.materials)
  const statues = new GeometryBatch()
  for (const { x, z, scale, base } of sentinels) buildSentinel(statues, x, z, scale, base)
  const entranceStatues = statues.build(palette.materials)
  for (const child of [...facade.children, ...pavement.children, ...entranceStatues.children]) {
    child.receiveShadow = true
    child.castShadow = ['masonry', 'weathered', 'bevel', 'statue', 'statueTrim', 'dark'].includes(child.name)
  }
  const flanks = [-1, 1].map((side) => {
    const terrain = new GeometryBatch()
    buildFlank(terrain, side)
    return { side, geometry: terrain.build(palette.materials) }
  })
  return { mountains, facade, pavement, chamberBackdrop, entranceStatues, flanks, palette: palette.materials, dispose: () => {
    for (const scene of [mountains, facade, pavement, chamberBackdrop, entranceStatues, ...flanks.map(({ geometry }) => geometry)]) {
      scene.traverse((child) => { if (child instanceof Mesh) child.geometry.dispose() })
    }
    palette.dispose()
  } }
}

function LightVeil({ position, size, color, strength, flat = false }: {
  position: Point; size: [number, number]; color: string; strength: number; flat?: boolean
}) {
  const uniforms = useMemo(() => ({ color: { value: new Color(color) }, strength: { value: strength } }), [color, strength])
  return (
    <mesh position={position} rotation-x={flat ? -Math.PI / 2 : 0} renderOrder={2}>
      <planeGeometry args={size} />
      <shaderMaterial vertexShader={lightVeilVertex} fragmentShader={lightVeilFragment} uniforms={uniforms}
        transparent depthWrite={false} blending={AdditiveBlending} />
    </mesh>
  )
}

function Atmosphere({ reduced }: { reduced: boolean }) {
  const dust = useRef<Group>(null)
  const water = useMemo(() => ({ time: { value: 0 } }), [])
  const positions = useMemo(() => {
    const random = makeRandom(8743)
    const points = new Float32Array(320 * 3)
    for (let i = 0; i < points.length; i += 3) {
      points[i] = (random() - 0.5) * 42
      points[i + 1] = 0.34 + random() ** 1.6 * 16
      points[i + 2] = -13 + random() * 62
    }
    return new BufferAttribute(points, 3)
  }, [])
  useFrame(({ clock }) => {
    if (!dust.current) return
    const time = reduced ? 0 : clock.elapsedTime
    dust.current.position.set(Math.sin(time * 0.22) * 0.72, Math.sin(time * 0.37) * 0.21, 0)
    water.time.value = time
  })
  return (
    <>
      <mesh position={[0, 0, 0]} frustumCulled={false}>
        <sphereGeometry args={[184, 28, 18]} />
        <shaderMaterial vertexShader={skyVertex} fragmentShader={skyFragment} side={BackSide} depthWrite={false} />
      </mesh>
      <LightVeil position={[0, 7.3, -11.2]} size={[10, 16]} color="#f6a04f" strength={0.27} />
      <LightVeil position={[0, 6.7, -11.05]} size={[2.8, 12]} color="#ffd08a" strength={0.24} />
      <LightVeil position={[-16, 1.4, -12]} size={[30, 4.7]} color="#b8a290" strength={0.11} />
      <LightVeil position={[16, 1.45, -8]} size={[27, 4.5]} color="#aba09b" strength={0.09} />
      {falls.map(([x, z, height, width]) => <group key={x} position={[x, 0, z]} rotation-y={-0.31 * Math.sign(x)}>
        <mesh position-y={height / 2} renderOrder={1}>
          <planeGeometry args={[width * 1.5, height]} />
          <shaderMaterial vertexShader={lightVeilVertex} fragmentShader={waterfallFragment} uniforms={water}
            side={DoubleSide} transparent depthWrite={false} />
        </mesh>
        <LightVeil position={[0, 0.88, 0.2]} size={[width * 3.9, 3.1]} color="#b6d7d5" strength={0.22} />
      </group>)}
      {[-1, 1].map((side) => [2.8, 12.2, 21.6].map((z) => (
        <LightVeil key={`${side}-${z}`} position={[8.7 * side, 1.26, z + 0.26]} size={[3.7, 2.2]} color="#ffc072" strength={0.39} />
      )))}
      <group ref={dust}>
        <points>
          <bufferGeometry><primitive attach="attributes-position" object={positions} /></bufferGeometry>
          <pointsMaterial color="#ffcf91" opacity={0.52} size={0.067} transparent depthWrite={false} blending={AdditiveBlending} />
        </points>
      </group>
    </>
  )
}

function createTrail() {
  const knots = [new Vector3(0.65, 0, 16.2), new Vector3(0.2, 0, 8), new Vector3(-0.2, 0, -1.7), new Vector3(-1.3, 0, -5.5), new Vector3(-3.72, 2.55, -10.33)]
  const geometry = new BufferGeometry()
  const position: number[] = []
  for (let section = 1; section < knots.length; section++) {
    const origin = knots[section - 1]
    const end = knots[section]
    const count = Math.ceil(origin.distanceTo(end) * 1.4)
    for (let step = 0; step < count; step++) {
      const point = origin.clone().lerp(end, step / count)
      const stairHeight = Math.min(2.52, Math.max(0, Math.floor((-point.z - 5.61) / 0.49 + 1) * 0.21))
      const px = point.x, py = stairHeight + 0.032, pz = point.z
      position.push(px - 0.28, py, pz + 0.12, px, py, pz - 0.15, px, py, pz - 0.07,
        px - 0.28, py, pz + 0.12, px, py, pz - 0.07, px - 0.28, py, pz + 0.2,
        px, py, pz - 0.15, px + 0.28, py, pz + 0.12, px + 0.28, py, pz + 0.2,
        px, py, pz - 0.15, px + 0.28, py, pz + 0.2, px, py, pz - 0.07)
    }
  }
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  return geometry
}

function Guidance({ reduced, guidance, exploration, playing }: { reduced: boolean; guidance: React.RefObject<boolean>; exploration: Exploration; playing: boolean }) {
  const marker = useRef<Group>(null)
  const cues = useRef<Group>(null)
  const anchor = useRef<Group>(null)
  const trail = useMemo(createTrail, [])
  useEffect(() => () => trail.dispose(), [trail])
  useFrame(({ clock }) => {
    if (cues.current) cues.current.visible = guidance.current && (!playing || !exploration.state.sequence)
    if (anchor.current && playing) {
      const { checkpoint, claimedOrbIds, ascended } = journey.getState()
      const atFinalObjective = checkpoint === 'chamber' && claimedOrbIds.length === essences.length && !ascended
      anchor.current.visible = atFinalObjective || (checkpoint !== 'palace-entered' && checkpoint !== 'chamber')
      if (checkpoint === 'courtyard') anchor.current.position.set(...markerPosition)
      else if (atFinalObjective) anchor.current.position.set(altarApproach.x, stairTop + 2.66, altarApproach.z)
      else anchor.current.position.set(0, 5.39, gateIsOpen(checkpoint) ? -12.87 : -10.71)
    }
    if (!marker.current) return
    marker.current.position.y = reduced ? 0 : Math.sin(clock.elapsedTime * 1.56) * 0.14
    marker.current.rotation.y = reduced ? 0 : Math.sin(clock.elapsedTime * 0.8) * 0.2
  })
  return (
    <group ref={cues} visible={false}>
      {!playing && <><mesh geometry={trail}>
        <meshBasicMaterial color="#ffca74" side={DoubleSide} />
      </mesh>
      <LightVeil position={[0.21, 0.037, 6.1]} size={[1.6, 25]} color="#ffa23f" strength={0.38} flat /></>}
      {playing && <FollowingTrail exploration={exploration} />}
      <group ref={anchor} position={markerPosition}>
        <group ref={marker}>
          <mesh rotation-z={Math.PI / 4}>
            <torusGeometry args={[0.39, 0.048, 5, 4]} />
            <meshBasicMaterial color="#ffcc79" />
          </mesh>
          <mesh><octahedronGeometry args={[0.17, 0]} /><meshBasicMaterial color="#fff0bd" /></mesh>
          <LightVeil position={[0, 0, 0.06]} size={[2.2, 2.2]} color="#ffbd69" strength={0.46} />
        </group>
      </group>
    </group>
  )
}

export const PalaceWorld = memo(function PalaceWorld({ reduced, low, guidance, exploration, playing, debug }: {
  reduced: boolean; low: boolean; guidance: React.RefObject<boolean>; exploration: Exploration; playing: boolean; debug: boolean
}) {
  const environment = useMemo(createEnvironment, [])
  const online = useStore(realmUi, state => state.online)
  const courtyard = useRef<Group>(null)
  useEffect(() => environment.dispose, [environment])
  useFrame(() => {
    const position = exploration.player.position
    environment.chamberBackdrop.visible = !playing || !insideChamber(position)
    if (courtyard.current) courtyard.current.visible = !playing || position.z > -27.5
  })
  return (
    <>
      <fogExp2 attach="fog" args={['#716978', 0.0121]} />
      <hemisphereLight args={['#b9c5ef', '#53462f', 1.18]} />
      <directionalLight position={[19, 29, 14]} color="#ffd39b" intensity={2.56} castShadow shadow-mapSize={[1536, 1536]}
        shadow-camera-left={-29} shadow-camera-right={29} shadow-camera-top={29} shadow-camera-bottom={-29}
        shadow-camera-far={83} shadow-normalBias={0.037} shadow-autoUpdate={false} shadow-needsUpdate />
      <directionalLight position={[-21, 13, -23]} color="#a2bdfa" intensity={1.36} />
      <directionalLight position={[31, 14, -30]} color="#ffc087" intensity={2.12} />
      <pointLight position={[0, 7.7, -6.6]} color="#ffb658" intensity={153} distance={20} decay={2} />
      <primitive object={environment.facade} dispose={null} />
      <primitive object={environment.chamberBackdrop} dispose={null} />
      <PalaceGate palette={environment.palette} exploration={exploration} playing={playing} reduced={reduced} />
      <group ref={courtyard}>
        <primitive object={environment.mountains} dispose={null} />
        {environment.flanks.map(({ side, geometry }) => <primitive key={side} object={geometry} position-x={playing ? side * 12 : 0} dispose={null} />)}
        {playing && <CourtyardDetails palette={environment.palette} reduced={reduced} />}
      </group>
      <primitive object={environment.pavement} dispose={null} />
      <primitive object={environment.entranceStatues} visible={!playing} dispose={null} />
      <Atmosphere reduced={reduced || low} />
      {playing && <>
        <AncientGuardian palette={environment.palette} exploration={exploration} reduced={reduced} />
        <SacredChamber palette={environment.palette} exploration={exploration} reduced={reduced} low={low} />
        <RealmKeyEffect reduced={reduced || low} />
        {online && <RealmVisitors reduced={reduced} />}
        {import.meta.env.DEV && debug && <ColliderDebug exploration={exploration} />}
      </>}
      <LearnerAvatar exploration={exploration} reduced={reduced} still={reduced || low} playing={playing} palette={environment.palette} />
      <Guidance reduced={reduced || low} guidance={guidance} exploration={exploration} playing={playing} />
    </>
  )
})
