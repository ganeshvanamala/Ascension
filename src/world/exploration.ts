import { createFollowCamera } from './followCamera.ts'
import { atGuardian, routeToDestination, routeToNearbyOrb } from './guidance.ts'
import { createPlayerMotor, damp } from './playerMotor.ts'
import { doorApproach, spawn, stairTop, vestibuleSpawn } from './courtyard.ts'
import type { GroundPoint, Position } from './courtyard.ts'
import type { WorldInput } from './input.ts'
import { gateIsOpen } from '../state/persistence.ts'
import type { Checkpoint } from '../state/persistence.ts'
import type { Interaction, Sequence } from '../state/journey.ts'
import { canTraverse } from './collision.ts'
import { realmAvatarSolids } from '../features/multiplayer/realmWorld.ts'
import { altarApproach, chamber, chamberEntrance, insideChamber, pedestals } from './chamber.ts'
import { essences, findEssence } from '../content/essences.ts'
import type { EssenceId } from '../content/essences.ts'

const noClaims: readonly EssenceId[] = []

export function interactionAt(position: Position, checkpoint: Checkpoint, claimed = noClaims, ascended = false): Interaction | null {
  if (atGuardian(position)) return 'guardian'
  if (checkpoint === 'chamber' && inChamber(position)) {
    const fromAltar = Math.hypot(position.x, position.z - chamber.z)
    if (!ascended && claimed.length === essences.length && fromAltar > chamber.altarRadius && fromAltar < chamber.altarRadius + 2.1) {
      const radius = chamber.altarRadius + 0.62
      if (canTraverse(position, { x: position.x * radius / fromAltar, z: chamber.z + (position.z - chamber.z) * radius / fromAltar }, true)) {
        return 'central-altar'
      }
    }
    for (const { x, z, essence } of pedestals) {
      const dx = position.x - x
      const dz = position.z - z
      const distance = Math.hypot(dx, dz)
      const approachRadius = chamber.pedestalRadius + 0.63
      if (distance > 0 && distance <= 3.12 &&
          canTraverse(position, { x: x + dx / distance * approachRadius, z: z + dz / distance * approachRadius }, true)) return essence.id
    }
  }
  if (!gateIsOpen(checkpoint) && Math.hypot(position.x - doorApproach.x, position.z - doorApproach.z) < 1.45 &&
      Math.abs(position.y - doorApproach.y) < 0.53 && canTraverse(position, doorApproach)) {
    return checkpoint === 'guardian-briefed' ? 'open-door' : 'sealed-door'
  }
  return null
}

export function inVestibule(position: Position) {
  return position.z < -12.55 && Math.abs(position.x) < 2.64 && position.y > 2.37
}

export function inChamber(position: Position) {
  return position.z <= chamber.thresholdZ && position.y > 2.37 && insideChamber(position)
}

export function createExploration() {
  const player = createPlayerMotor()
  let rig = createFollowCamera()
  let idle = 0
  let lastTrail: GroundPoint | undefined
  let cameraYaw = -0.018
  let lastCheckpoint: Checkpoint | undefined
  let lastClaims = noClaims
  let wasLocked = false
  const state = {
    view: rig.update(spawn, 0, false, false),
    route: [] as GroundPoint[],
    trailVersion: 0,
    reached: false,
    guide: 'en-route' as 'en-route' | 'hint' | 'reached',
    handoff: 0,
    interaction: null as Interaction | null,
    sequence: null as Sequence | null,
    sequenceProgress: 0,
    altarCharge: 0,
  }

  function relocateWithCamera(position: Position, narrow: boolean, open: boolean) {
    player.relocate(position, open)
    rig = createFollowCamera(position)
    state.view = rig.update(position, 0, false, narrow, open)
    state.handoff = 1
  }

  function restore(checkpoint: Checkpoint, narrow: boolean, ascended = false) {
    if (checkpoint !== 'palace-entered' && checkpoint !== 'chamber') return
    const position = checkpoint === 'chamber' ? { ...(ascended ? altarApproach : chamberEntrance), y: stairTop } : vestibuleSpawn
    relocateWithCamera(position, narrow, true)
  }

  function returnToCourtyard(narrow: boolean, checkpoint: Checkpoint) {
    relocateWithCamera(spawn, narrow, gateIsOpen(checkpoint))
  }

  function update(dt: number, input: WorldInput, reduced: boolean, narrow: boolean,
    checkpoint: Checkpoint = 'courtyard', locked = false, claimed = noClaims, ascended = false) {
    const previous = state.view
    const previousYaw = previous.yaw
    const previousPitch = previous.pitch
    const previousDistance = previous.distance
    const oldX = previous.eye.x
    const oldY = previous.eye.y
    const oldZ = previous.eye.z
    const previousHandoff = state.handoff
    const oldDistance = player.pose.distance
    if (locked && !wasLocked) {
      input.reset()
      player.stop()
    }
    wasLocked = locked
    const intent = input.sample(dt)
    const open = gateIsOpen(checkpoint)
    if (!locked) {
      rig.orbit(intent.horizontal, intent.vertical)
      player.advance(dt, intent.move, cameraYaw, open, realmAvatarSolids())
    }
    state.view = rig.update(player.pose, dt, reduced, narrow, open)
    cameraYaw = state.view.yaw
    state.handoff = reduced ? 1 : damp(state.handoff, 1, 6, dt)
    const moving = !locked && (player.pose.distance - oldDistance > 0.004 || Boolean(intent.horizontal || intent.vertical))
    if (moving) idle = 0
    else if (!locked) idle += dt

    state.interaction = locked ? null : interactionAt(player.position, checkpoint, claimed, ascended)
    state.reached = checkpoint === 'courtyard' && state.interaction === 'guardian'
    state.guide = state.reached ? 'reached' : idle >= 19 ? 'hint' : 'en-route'
    const orb = findEssence(state.interaction)
    const hideTrail = state.reached || locked || ascended || (checkpoint === 'chamber' && claimed.length < essences.length &&
      orb !== undefined && !claimed.includes(orb.id))
    if (hideTrail) {
      if (state.route.length) {
        state.route = []
        state.trailVersion++
      }
      lastTrail = undefined
    } else if (lastCheckpoint !== checkpoint || lastClaims !== claimed || !lastTrail ||
      Math.hypot(lastTrail.x - player.position.x, lastTrail.z - player.position.z) >= 0.83) {
      lastTrail = { x: player.position.x, z: player.position.z }
      state.route = checkpoint === 'chamber' ? routeToNearbyOrb(lastTrail, claimed) :
        routeToDestination(lastTrail, checkpoint === 'palace-entered' ? 'chamber-entry' : checkpoint === 'courtyard' ? 'guardian' : open ? 'threshold' : 'door')
      state.trailVersion++
    }
    lastCheckpoint = checkpoint
    lastClaims = claimed
    return moving || Math.abs(previousHandoff - state.handoff) > 0.001 ||
      Math.abs(previousYaw - state.view.yaw) + Math.abs(previousPitch - state.view.pitch) + Math.abs(previousDistance - state.view.distance) > 0.001 ||
      Math.hypot(oldX - state.view.eye.x, oldY - state.view.eye.y, oldZ - state.view.eye.z) > 0.004
  }

  return { player, state, update, restore, returnToCourtyard }
}

export type Exploration = ReturnType<typeof createExploration>
