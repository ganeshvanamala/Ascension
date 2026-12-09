import { useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Vector3 } from 'three'
import type { Color } from 'three'
import { entranceDuration, entranceFrame, reducedEntranceDuration } from '../animations/entrance'
import { createCinematicClock } from '../animations/cinematicClock'
import { journey } from '../state/journey'
import type { ScenePhase, Sequence, TimedSequence } from '../state/journey'
import type { GraphicsTier } from '../utils/webgl'
import { PalaceWorld } from './PalaceWorld'
import { createExploration, inChamber, inVestibule } from '../world/exploration'
import type { WorldInput } from '../world/input'
import { gateZ, guardianPosition } from '../world/courtyard'
import type { Position } from '../world/courtyard'
import { cameraClearance } from '../world/collision'
import { damp } from '../world/playerMotor'
import { gateIsOpen } from '../state/persistence'
import { chamber, pedestals } from '../world/chamber'
import { awakeningCue, claimDuration, easeBetween, reducedClaimDuration } from '../world/awakening'
import { essences } from '../content/essences'
import { stairTop } from '../world/courtyard'
import { altarChargeDuration, ascensionDuration, ascensionFrame, reducedAscensionDuration } from '../world/ascension'
import type { SoundZone } from '../audio/soundscape'
import { realmAvailableHere, realmUi } from '../features/realm/realmUi'
import { isCourtyard, localPose, nearbySeeker, realmKeyRock, realmWorld } from '../features/multiplayer/realmWorld'
import { sprintSpeed } from '../world/playerMotor'

type SceneProps = {
  surface: RefObject<HTMLElement | null>; run: number; reduced: boolean; graphics: GraphicsTier;
  phase: ScenePhase; onFailure: () => void;
  input: WorldInput; setSoundZone: (zone: SoundZone) => void;
}
const fullResolution: [number, number] = [1, 1.35]

function isTimedSequence(sequence: Sequence | null): sequence is TimedSequence {
  return sequence === 'blessing' || sequence === 'door' || sequence === 'chamber-reveal' || sequence === 'essence-claim' || sequence === 'ascension'
}

function sequenceDuration(sequence: Sequence | null, reduced: boolean) {
  switch (sequence) {
    case 'blessing': return reduced ? 250 : 2410
    case 'door': return reduced ? 280 : 1830
    case 'chamber-reveal': return reduced ? 620 : 7100
    case 'essence-claim': return reduced ? reducedClaimDuration : claimDuration
    case 'ascension': return reduced ? reducedAscensionDuration : ascensionDuration
    default: return 0
  }
}

type WorldDebug = {
  sample: () => { position: Position; yaw: number; speed: number; cameraYaw: number; cameraDistance: number; guide: string;
    route: number; calls: number; triangles: number; renders: number; contact: string; sequenceProgress: number; master: boolean; lift: number; masterYaw: number };
  relocate: (position: Position) => boolean;
  orbs: () => { name: string; color: string; visible: boolean }[];
  awakenings: () => { region: string; color: string; power: number }[];
  altar: () => string[];
  cinematic: () => { sequence: Sequence | null; doorAngle: number; pillarRise: number[];
    transfer: boolean; finalRibbons: boolean };
}

declare global {
  interface Window { __ascensionWorld?: WorldDebug }
}

function masterCameraAngle({ x, y, z, yaw }: Position & { yaw: number }) {
  const front = yaw + Math.PI
  const anchor = { x, y: y + 1.58, z }
  let result = front
  let best = -1
  for (const offset of [-0.21, 0.21, -0.53, 0.53, -0.91, 0.91, -1.36, 1.36]) {
    const angle = front + offset
    const eye = { x: x + Math.sin(angle) * 4.85, y: y + 2.35, z: z + Math.cos(angle) * 4.85 }
    const resultScore = cameraClearance(anchor, eye, 0.27, true) - Math.abs(offset) * 0.10
    if (resultScore > best) {
      best = resultScore
      result = angle
    }
  }
  return result
}

function SceneDirector({ surface, run, reduced, graphics, phase, input, onFailure, setSoundZone }: SceneProps) {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const canvas = gl.domElement
  const viewport = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
  const guidance = useRef(false)
  const shot = useRef<ReturnType<typeof entranceFrame> | null>(null)
  const readyFrame = useRef<number | null>(null)
  const renders = useRef(0)
  const exploration = useMemo(createExploration, [])
  const restored = useRef(false)
  const wasOnline = useRef(false)
  const [sequenceClock, entranceClock] = useMemo(() => [createCinematicClock(), createCinematicClock()], [])
  const altarStart = useRef<number | null>(null)
  const masterShot = useRef({ angle: 0, blend: 0, summary: false, turn: 0 })
  const conversation = useRef({ blend: 0, eye: new Vector3(), center: new Vector3() })
  const chamberShot = useRef({
    archiveBlend: 0, archiveTarget: new Vector3(), front: 0,
    claimEye: new Vector3(), claimTarget: new Vector3(), returnBlend: 0, progress: 0,
  })
  const debug = useMemo(() => import.meta.env.DEV && new URLSearchParams(location.search).has('colliders'), [])
  const vectors = useMemo(() => ({ landing: new Vector3(), push: new Vector3(), target: new Vector3(), close: new Vector3(), eye: new Vector3(), follow: new Vector3() }), [])

  useEffect(() => {
    function onContextLoss(event: Event) {
      event.preventDefault()
      onFailure()
    }
    canvas.addEventListener('webglcontextlost', onContextLoss)
    return () => {
      canvas.removeEventListener('webglcontextlost', onContextLoss)
      if (readyFrame.current !== null) cancelAnimationFrame(readyFrame.current)
    }
  }, [canvas, onFailure])

  useEffect(() => {
    function pauseClocks() {
      if (!document.hidden) return
      sequenceClock.pause()
      entranceClock.pause()
    }
    document.addEventListener('visibilitychange', pauseClocks)
    return () => document.removeEventListener('visibilitychange', pauseClocks)
  }, [sequenceClock, entranceClock])

  useEffect(() => {
    if (phase !== 'crossing') {
      shot.current = null
      if (phase === 'arrival') invalidate()
      return
    }
    const checkpoint = journey.getState().checkpoint
    const resuming = checkpoint === 'palace-entered' || checkpoint === 'chamber'
    const duration = reduced ? reducedEntranceDuration : entranceDuration
    entranceClock.reset()
    let animation = 0
    let cut = false
    const update = (now: number) => {
      if (document.hidden) {
        animation = requestAnimationFrame(update)
        return
      }
      const progress = entranceClock.frame(now, duration)
      const frame = entranceFrame(progress, reduced, resuming)
      shot.current = frame
      const style = surface.current?.style
      style?.setProperty('--caption', String(frame.caption))
      style?.setProperty('--ray-opacity', String(frame.streaks))
      style?.setProperty('--flash', String(frame.flash))
      style?.setProperty('--dissolve', String(frame.dissolve))
      style?.setProperty('--return-veil', String(resuming ? frame.dissolve : 0))
      style?.setProperty('--ray-scale', String(0.78 + progress * 1.25))
      style?.setProperty('--software-scale', String(frame.arrival ? 1 : 1 + frame.push * 1.8))
      if (frame.arrival && !cut) {
        cut = true
        invalidate()
      }
      if (progress < 1) animation = requestAnimationFrame(update)
      else journey.getState().arrive(run)
    }
    animation = requestAnimationFrame(update)
    return () => cancelAnimationFrame(animation)
  }, [phase, run, surface, reduced, invalidate, entranceClock])

  useEffect(() => {
    if (phase !== 'arrival') return
    let animation = 0
    let previous = performance.now()
    let lastRender = 0
    let remainingFrames = 2
    const narrow = viewport.width / viewport.height < 1.08
    const needsDemand = graphics === 'low' || reduced
    if (!restored.current) {
      const { checkpoint, ascended } = journey.getState()
      exploration.restore(checkpoint, narrow, ascended)
      restored.current = true
    }
    const tick = (now: number) => {
      const dt = Math.max(0, Math.min((now - previous) / 1000, 0.12))
      previous = now
      if (!document.hidden && dt > 0) {
        const versionBefore = exploration.state.trailVersion
        const actions = journey.getState()
        const { checkpoint, sequence, activeEssence, claimedOrbIds, ascended, masterTurn } = actions
        let { summaryOpen } = actions
        const realm = realmUi.getState()
        if (realm.entryStartedAt !== null) remainingFrames = 3
        if (realm.online && !wasOnline.current && !sequence) {
          if (summaryOpen) { actions.continueExploring(run); summaryOpen = false }
          if (!isCourtyard(exploration.player.position)) exploration.returnToCourtyard(narrow, checkpoint)
          wasOnline.current = true
          remainingFrames = 3
        }
        if (!realm.online) wasOnline.current = false
        const previousSequence = exploration.state.sequence
        const sequenceChanged = previousSequence !== sequence
        if (sequenceChanged) {
          exploration.state.sequence = sequence
          exploration.state.sequenceProgress = 0
          sequenceClock.reset()
          if (sequence === 'ascension') {
            surface.current?.style.setProperty('--ascension-title', '0')
            surface.current?.style.setProperty('--ascension-veil', '0')
          }
        }
        const master = masterShot.current
        const summaryChanged = master.summary !== summaryOpen
        const turnChanged = master.turn !== masterTurn
        master.turn = masterTurn
        if (summaryChanged && summaryOpen && !inChamber(exploration.player.position)) exploration.restore('chamber', narrow, true)
        if ((sequenceChanged && sequence === 'ascension') || (summaryChanged && summaryOpen && previousSequence !== 'ascension')) {
          master.angle = masterCameraAngle(exploration.player.pose)
        }
        const priorMasterBlend = master.blend
        if (summaryChanged && summaryOpen && previousSequence === 'ascension') master.blend = 1
        master.blend = reduced ? Number(summaryOpen) : damp(master.blend, Number(summaryOpen), 6.2, dt)
        master.summary = summaryOpen
        const altarReady = checkpoint === 'chamber' && claimedOrbIds.length === essences.length && sequence === null
        if (altarReady && altarStart.current === null) altarStart.current = now
        exploration.state.altarCharge = ascended || reduced ? 1 : altarStart.current === null ? 0 : Math.min(1, (now - altarStart.current) / altarChargeDuration)
        const timed = isTimedSequence(sequence)
        const locked = sequence !== null || summaryOpen || realm.panel !== null
        const changed = exploration.update(dt, input, reduced, narrow, checkpoint, locked, claimedOrbIds, ascended)
        const position = exploration.player.position
        const courtyard = isCourtyard(position)
        const keyNearby = realmAvailableHere && !realm.discovered && !locked && courtyard &&
          Math.hypot(position.x - realmKeyRock.x, position.z - realmKeyRock.z) < realmKeyRock.radius
        const nearby = realm.online && !locked && courtyard ? nearbySeeker(position, now) ?? null : null
        if (keyNearby !== realm.keyNearby || nearby?.id !== realm.nearby?.id || nearby?.name !== realm.nearby?.name) {
          realmUi.setState({ keyNearby, nearby })
          remainingFrames = 3
        }
        if (realm.online) {
          const pose = exploration.player.pose
          localPose.visible = courtyard && !summaryOpen
          if (courtyard) {
            localPose.position = { x: pose.x, y: pose.y, z: pose.z }
            localPose.yaw = pose.yaw
            localPose.gait = pose.speed < 0.16 ? 'idle' : pose.speed > sprintSpeed * 0.76 ? 'run' : 'walk'
            if (realmWorld.getState().seekers.length > 0) remainingFrames = 3
          }
        } else localPose.visible = false
        setSoundZone(inChamber(position) ? 'chamber' : inVestibule(position) ? 'passage' : 'courtyard')
        actions.updateInteraction(run, exploration.state.interaction)
        if (!actions.tutorialCompleted && exploration.player.pose.distance > 0.84) actions.demonstrateMovement(run)
        actions.updateGuide(run, exploration.state.guide)
        if (checkpoint === 'doors-open' && inVestibule(exploration.player.position)) actions.enterPalace(run)
        if (checkpoint === 'palace-entered' && inChamber(exploration.player.position)) actions.enterChamber(run)
        if (sequence === 'essence-claim' && exploration.state.sequenceProgress >= awakeningCue) actions.showAwakening(run)
        if (timed && exploration.state.sequenceProgress >= 1) actions.finishSequence(run, sequence)

        const shot = chamberShot.current
        const priorArchiveBlend = shot.archiveBlend
        const priorReturnBlend = shot.returnBlend
        if (sequenceChanged && sequence === 'orb-archive') {
          const pedestal = pedestals.find(({ essence }) => essence.id === activeEssence)
          if (pedestal) {
            const { x, z } = exploration.player.position
            const angle = Math.atan2(pedestal.x - x, z - pedestal.z)
            const inset = narrow ? 0 : 0.92
            shot.archiveTarget.set(pedestal.x + Math.cos(angle) * inset, stairTop + 2.82, pedestal.z + Math.sin(angle) * inset)
          }
        }
        if (!reduced && sequenceChanged && sequence === 'essence-claim') {
          shot.progress = 0
          const { x, y, z, yaw } = exploration.player.pose
          const source = pedestals.find(({ essence }) => essence.id === activeEssence)
          const facing = source ? Math.atan2(source.x - x, source.z - z) : yaw + Math.PI
          const anchor = { x, y: y + 1.4, z }
          const orb = source && { x: source.x, y: stairTop + 2.88, z: source.z }
          const range = narrow ? 5.8 : 5.15
          let score = -1
          for (const offset of [-1.1, 1.1, -1.35, 1.35, -1.56, 1.56]) {
            const angle = facing + offset
            const eye = { x: x + Math.sin(angle) * range, y: y + 2.62, z: z + Math.cos(angle) * range }
            const sightline = orb ? cameraClearance(orb, eye, 0.25, true) : 1
            const clear = cameraClearance(anchor, eye, 0.28, true) * 0.72 + sightline * 0.28 - Math.abs(1.35 - Math.abs(offset)) * 0.09
            if (clear > score) { score = clear; shot.front = angle }
          }
        }
        const archiveFocus = Number(sequence === 'orb-archive')
        shot.archiveBlend = reduced ? archiveFocus : damp(shot.archiveBlend, archiveFocus, 7.2, dt)
        if (sequenceChanged && previousSequence === 'essence-claim') {
          shot.returnBlend = shot.progress > 0.06 && shot.progress < 0.985 ? 1 : 0
        }
        shot.returnBlend = reduced || sequence === 'essence-claim' ? 0 : damp(shot.returnBlend, 0, 13, dt)

        const frame = conversation.current
        const priorBlend = frame.blend
        const conversing = !reduced && (sequence === 'dialogue' || sequence === 'blessing')
        if (conversing && sequenceChanged && sequence === 'dialogue') {
          const player = exploration.player.position
          const center = { x: (player.x + guardianPosition.x) / 2, y: (player.y + guardianPosition.y) / 2 + 1.24,
            z: (player.z + guardianPosition.z) / 2 }
          const dx = guardianPosition.x - player.x, dz = guardianPosition.z - player.z
          const span = Math.max(0.6, Math.hypot(dx, dz))
          const width = narrow ? 3.98 : 3.52
          const desired = { x: center.x - dz / span * width, y: center.y + 0.12,
            z: center.z + Math.abs(dx) / span * width + 0.83 }
          const reach = cameraClearance(center, desired, 0.25, gateIsOpen(checkpoint))
          frame.center.set(center.x, center.y, center.z)
          frame.eye.set(center.x + (desired.x - center.x) * reach, center.y + (desired.y - center.y) * reach,
            center.z + (desired.z - center.z) * reach)
          if (reach < 0.35) {
            frame.eye.set(exploration.state.view.eye.x, exploration.state.view.eye.y, exploration.state.view.eye.z)
          }
        }
        frame.blend = reduced ? 0 : damp(frame.blend, conversing ? 1 : 0, 6.6, dt)
        if (changed || sequenceChanged || timed || summaryChanged || turnChanged || Math.abs(priorMasterBlend - master.blend) > 0.004 ||
            (altarReady && exploration.state.altarCharge < 1) || Math.abs(priorBlend - frame.blend) > 0.004 ||
            Math.abs(priorArchiveBlend - shot.archiveBlend) + Math.abs(priorReturnBlend - shot.returnBlend) > 0.004 ||
            versionBefore !== exploration.state.trailVersion) remainingFrames = 3
        if (needsDemand && remainingFrames > 0 && now - lastRender >= (graphics === 'low' ? (timed ? 45 : 74) : 16)) {
          invalidate()
          remainingFrames--
          lastRender = now
        }
      }
      animation = requestAnimationFrame(tick)
    }

    if (import.meta.env.DEV && (debug || new URLSearchParams(location.search).has('world-debug'))) {
      window.__ascensionWorld = {
        sample: () => ({ position: { ...exploration.player.position }, yaw: exploration.player.pose.yaw,
          speed: exploration.player.pose.speed, cameraYaw: exploration.state.view.yaw, cameraDistance: exploration.state.view.distance,
          guide: exploration.state.guide, route: exploration.state.route.length, contact: exploration.player.pose.contact,
          sequenceProgress: exploration.state.sequenceProgress, calls: gl.info.render.calls,
          master: scene.getObjectByName('master-armor')?.visible === true,
          lift: (scene.getObjectByName('learner-avatar')?.position.y ?? exploration.player.position.y) - exploration.player.position.y,
          masterYaw: scene.getObjectByName('learner-avatar')?.rotation.y ?? 0,
          triangles: gl.info.render.triangles, renders: renders.current }),
        relocate: (position) => {
          input.reset()
          const accepted = exploration.player.relocate(position, gateIsOpen(journey.getState().checkpoint))
          remainingFrames = 3
          return accepted
        },
        orbs: () => {
          const orbs: ReturnType<WorldDebug['orbs']> = []
          scene.getObjectByName('sacred-chamber')?.traverse((object) => {
            if (object.name.startsWith('orb-') && object instanceof Mesh && object.material instanceof MeshBasicMaterial) {
              orbs.push({ name: object.name, color: `#${object.material.color.getHexString().toUpperCase()}`, visible: object.parent?.visible === true })
            }
          })
          return orbs
        },
        awakenings: () => {
          const marks = new Map<string, ReturnType<WorldDebug['awakenings']>[number]>()
          scene.getObjectByName('learner-avatar')?.traverse((object) => {
            if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) return
            const accents = object.material.userData.awakening as { region: string; color: Color; power: { value: number } }[] | undefined
            for (const { region, color, power } of accents ?? []) {
              if (power.value > 0) marks.set(region, { region, color: `#${color.getHexString().toUpperCase()}`, power: power.value })
            }
          })
          return [...marks.values()]
        },
        altar: () => essences.filter(({ id }) => {
          const symbol = scene.getObjectByName(`altar-${id}`)?.children[0]
          return symbol instanceof Mesh && symbol.material instanceof MeshStandardMaterial && symbol.material.emissiveIntensity > 0
        }).map(({ id }) => id),
        cinematic: () => ({
          sequence: exploration.state.sequence,
          doorAngle: Math.abs(scene.getObjectByName('palace-door-1')?.rotation.y ?? 0),
          pillarRise: essences.map(({ id }) => {
            const pedestal = scene.getObjectByName(`stone-${id}`)
            return pedestal?.visible ? pedestal.position.y + 1.9 : 0
          }),
          transfer: scene.getObjectByName('essence-stream')?.visible === true,
          finalRibbons: scene.getObjectByName('altar-energy')?.visible === true,
        }),
      }
    }
    animation = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(animation)
      if (import.meta.env.DEV) delete window.__ascensionWorld
    }
  }, [phase, exploration, input, reduced, graphics, viewport.width, viewport.height, run, invalidate, gl, scene, debug, setSoundZone, sequenceClock, surface])

  useFrame(({ camera, size }) => {
    renders.current++
    const sequence = exploration.state.sequence
    const duration = sequenceDuration(sequence, reduced)
    if (duration && !document.hidden) {
      const progress = sequenceClock.frame(performance.now(), duration)
      exploration.state.sequenceProgress = progress
      if (sequence === 'ascension') {
        const title = reduced ? easeBetween(0.14, 0.34, progress) : easeBetween(0.63, 0.72, progress)
        const veil = reduced ? 0 : easeBetween(0, 0.23, progress) * (1 - easeBetween(0.52, 0.92, progress)) * 0.37
        surface.current?.style.setProperty('--ascension-title', String(title))
        surface.current?.style.setProperty('--ascension-veil', String(veil))
      }
    }
    const narrow = size.width / size.height < 1.08
    const arrived = phase === 'arrival' || (phase === 'crossing' && Boolean(shot.current?.arrival))
    const push = phase === 'crossing' && graphics === 'standard' ? (shot.current?.push ?? 0) : 0
    guidance.current = arrived && !masterShot.current.summary

    const time = reduced || graphics === 'low' ? 0 : performance.now() / 1000
    const drift = Math.sin(time * 0.21) * 0.43
    let revealBlend = 0
    let transferBlend = 0
    let masterBlend = 0
    if (arrived) {
      camera.position.set(-1.28 + drift * 0.22, 3.44, 22.8)
      if (phase === 'arrival') {
        const { view, handoff, sequence, sequenceProgress } = exploration.state
        const { eye, target } = view
        vectors.eye.set(eye.x, eye.y, eye.z)
        camera.position.lerp(vectors.eye, handoff)
        vectors.target.set(-0.69, narrow ? 4.59 : 4.04, 11.3)
        vectors.follow.set(target.x, target.y, target.z)
        const frame = conversation.current
        camera.position.lerp(frame.eye, frame.blend)
        vectors.target.lerp(vectors.follow, handoff).lerp(frame.center, frame.blend)
        const chamberFrame = chamberShot.current
        vectors.target.lerp(chamberFrame.archiveTarget, chamberFrame.archiveBlend)
        if (!reduced && sequence === 'door') {
          const doorView = easeBetween(0.02, 0.25, sequenceProgress) * (1 - easeBetween(0.80, 1, sequenceProgress))
          const { x, y, z } = exploration.player.pose
          vectors.push.set(x, y + 1.42, z)
          vectors.close.set(x * 0.35 + 0.42, stairTop + 2.9, gateZ + 7.35)
          const clearance = cameraClearance(vectors.push, vectors.close, 0.27, false)
          camera.position.lerp(vectors.close.lerp(vectors.push, 1 - clearance), doorView)
          vectors.target.lerp(vectors.follow.set(0, stairTop + (narrow ? 3.75 : 4.25), gateZ - 0.2), doorView)
        }
        if (!reduced) {
          if (sequence === 'essence-claim') {
            chamberFrame.progress = sequenceProgress
            const motion = easeBetween(0.035, 0.34, sequenceProgress) * (1 - easeBetween(0.74, 1, sequenceProgress))
            const { x, y, z } = exploration.player.pose
            const from = Math.atan2(camera.position.x - x, camera.position.z - z)
            const delta = chamberFrame.front - from
            const angle = from + Math.atan2(Math.sin(delta), Math.cos(delta)) * motion
            const h = Math.hypot(camera.position.x - x, camera.position.z - z)
            const radius = h + ((narrow ? 5.8 : 5.15) - h) * motion
            vectors.push.set(x, y + 1.42, z)
            vectors.close.set(x + Math.sin(angle) * radius, camera.position.y + (y + 2.62 - camera.position.y) * motion, z + Math.cos(angle) * radius)
            vectors.close.lerp(vectors.push, 1 - cameraClearance(vectors.push, vectors.close, 0.26, true))
            camera.position.lerp(vectors.close, Math.min(1, motion * 8))
            transferBlend = easeBetween(0.10, 0.37, sequenceProgress) * (1 - easeBetween(0.60, 0.84, sequenceProgress))
            vectors.follow.set(x, y + 1.28, z)
            const origin = pedestals.find(({ essence }) => essence.id === journey.getState().activeEssence)
            if (origin) vectors.follow.lerp(vectors.close.set(origin.x, stairTop + 2.88, origin.z), transferBlend * 0.42)
            vectors.target.lerp(vectors.follow, motion)
            chamberFrame.claimEye.copy(camera.position)
            chamberFrame.claimTarget.copy(vectors.target)
          } else if (chamberFrame.returnBlend > 0.003) {
            camera.position.lerp(chamberFrame.claimEye, chamberFrame.returnBlend)
            vectors.target.lerp(chamberFrame.claimTarget, chamberFrame.returnBlend)
          }
        }
        if (!reduced && sequence === 'chamber-reveal') {
          revealBlend = Math.sin(Math.PI * sequenceProgress) ** 2
          const angle = -0.33 + sequenceProgress * 0.68
          vectors.close.set(Math.sin(angle) * 13.1, narrow ? 8.1 : 7.2, chamber.z + Math.cos(angle) * 13.1)
          const player = exploration.player.position
          vectors.push.set(player.x, player.y + 1.75, player.z)
          vectors.close.lerp(vectors.push, 1 - cameraClearance(vectors.push, vectors.close, 0.28, true))
          camera.position.lerp(vectors.close, revealBlend)
          vectors.target.lerp(vectors.follow.set(0, 5.1, chamber.z - 2.4), revealBlend)
        }
        const ascending = sequence === 'ascension'
        masterBlend = ascending && !reduced ? easeBetween(0.025, 0.56, sequenceProgress) : masterShot.current.blend
        if (masterBlend > 0.001) {
          const { x, y, z } = exploration.player.pose
          const lift = ascending ? ascensionFrame(sequenceProgress, reduced).lift : 0
          const from = Math.atan2(camera.position.x - x, camera.position.z - z)
          const delta = masterShot.current.angle - from
          const angle = from + Math.atan2(Math.sin(delta), Math.cos(delta)) * masterBlend
          const fromRadius = Math.hypot(camera.position.x - x, camera.position.z - z)
          const radius = fromRadius + ((narrow ? 4.55 : 4.72) - fromRadius) * masterBlend
          vectors.push.set(x, y + lift + 1.57, z)
          vectors.close.set(x + Math.sin(angle) * radius,
            camera.position.y + (y + 2.16 + lift * 0.84 - camera.position.y) * masterBlend, z + Math.cos(angle) * radius)
          vectors.close.lerp(vectors.push, 1 - cameraClearance(vectors.push, vectors.close, 0.26, true))
          camera.position.lerp(vectors.close, Math.min(1, masterBlend * 8))
          vectors.target.lerp(vectors.follow.set(x, y + lift + 0.98, z), masterBlend)
        }
        camera.lookAt(vectors.target)
      } else camera.lookAt(0.5, narrow ? 6.9 : 5.25, -12)
    } else {
      vectors.landing.set((narrow ? 0.05 : 1.5) + drift, narrow ? 10.6 : 8.8, narrow ? 51 : 49)
      vectors.push.set(0.12, 7.18, -0.4)
      vectors.target.set(narrow ? 0.0 : -10.8, narrow ? 8.0 : 10.0, -12)
      vectors.close.set(0, 7.75, -11.7)
      camera.position.copy(vectors.landing).lerp(vectors.push, push)
      camera.lookAt(vectors.target.lerp(vectors.close, push))
    }
    if (camera instanceof PerspectiveCamera) {
      const realmEntry = realmUi.getState().entryStartedAt
      const realmProgress = !reduced && realmEntry !== null ? Math.min(1, Math.max(0, (performance.now() - realmEntry) / 1350)) : 0
      const realmZoom = Math.sin(Math.PI * realmProgress) ** 2 * 8
      const fov = (arrived ? (narrow ? 58 : 45) + revealBlend * 9 + transferBlend * 7 - masterBlend * 6 : (narrow ? 59 : 43) - 12 * push) - realmZoom
      if (camera.fov !== fov) {
        camera.fov = fov
        camera.updateProjectionMatrix()
      }
    }
    if (readyFrame.current === null) readyFrame.current = requestAnimationFrame(() => journey.getState().ready(run))
  }, -1)

  return <PalaceWorld reduced={reduced} low={graphics === 'low'} guidance={guidance} exploration={exploration} playing={phase === 'arrival'} debug={debug} />
}

export default function JourneyCanvas(props: SceneProps) {
  const low = props.graphics === 'low'
  const dpr = low ? (props.phase === 'arrival' ? 0.72 : 0.86) : fullResolution
  return (
    <Canvas camera={{ near: 0.14, far: 280, fov: 43 }} dpr={dpr} shadows={low ? false : 'percentage'}
      frameloop={low || props.reduced ? 'demand' : 'always'}
      gl={{ alpha: false, antialias: !low, powerPreference: 'high-performance' }}>
      <SceneDirector {...props} />
    </Canvas>
  )
}
