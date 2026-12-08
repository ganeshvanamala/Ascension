import { cameraClearance, groundAt } from './collision.ts'
import { spawn } from './courtyard.ts'
import type { Position } from './courtyard.ts'
import { damp, dampAngle } from './playerMotor.ts'

const trailingDistance = 7.28
const defaultPitch = 0.3

export function createFollowCamera(start: Position = spawn) {
  let desiredYaw = -0.018
  let desiredPitch = defaultPitch
  let yaw = desiredYaw, pitch = desiredPitch
  let distance = trailingDistance
  const anchor: Position = { ...start, y: start.y + 1.27 }
  const eye: Position = { ...anchor }
  const target: Position = { ...anchor }
  const desired: Position = { ...anchor }

  function orbit(horizontal: number, vertical: number) {
    desiredYaw += horizontal
    desiredPitch = Math.max(0.09, Math.min(0.69, desiredPitch + vertical))
  }

  function update(player: Position, dt: number, reduced: boolean, narrow: boolean, gateOpen = false) {
    yaw = dampAngle(yaw, desiredYaw, reduced ? 32 : 19, dt)
    pitch = damp(pitch, desiredPitch, reduced ? 32 : 16, dt)
    const follow = reduced ? 25 : 16
    anchor.x = damp(anchor.x, player.x, follow, dt)
    anchor.y = damp(anchor.y, player.y + 1.31, follow, dt)
    anchor.z = damp(anchor.z, player.z, follow, dt)
    const reach = narrow ? trailingDistance - 0.64 : trailingDistance
    // Cast from the actual player, then use the same safe anchor for the damped boom.
    const origin = { x: player.x, y: player.y + 1.31, z: player.z }
    const anchorFraction = cameraClearance(origin, anchor, 0.24, gateOpen)
    const safeX = origin.x + (anchor.x - origin.x) * anchorFraction
    const safeY = origin.y + (anchor.y - origin.y) * anchorFraction
    const safeZ = origin.z + (anchor.z - origin.z) * anchorFraction
    const horizontal = Math.cos(pitch) * reach
    desired.x = safeX + Math.sin(yaw) * horizontal
    desired.y = safeY + Math.sin(pitch) * reach
    desired.z = safeZ + Math.cos(yaw) * horizontal
    const safeAnchor = { x: safeX, y: safeY, z: safeZ }
    const allowed = reach * cameraClearance(safeAnchor, desired, 0.24, gateOpen)
    distance = allowed < distance ? allowed : damp(distance, allowed, 5, dt)
    const fraction = distance / reach
    eye.x = safeX + (desired.x - safeX) * fraction
    eye.y = Math.max(safeY + (desired.y - safeY) * fraction, groundAt(eye.x, safeZ + (desired.z - safeZ) * fraction) + 0.24)
    eye.z = safeZ + (desired.z - safeZ) * fraction
    const lead = Math.min(narrow ? 3.1 : 2.35, distance * 0.55)
    target.x = safeX - Math.sin(yaw) * lead
    target.y = safeY + (narrow ? 1.13 : 0.88)
    target.z = safeZ - Math.cos(yaw) * lead
    return { eye, target, yaw, pitch, distance }
  }

  return { orbit, update }
}
