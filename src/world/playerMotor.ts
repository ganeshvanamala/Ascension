import { groundAt, maxStep, occupies, slideCapsule } from './collision.ts'
import { spawn } from './courtyard.ts'
import type { Position } from './courtyard.ts'
import type { Solid } from './courtyard.ts'

export type MoveIntent = { right: number; forward: number; sprint: boolean }
export const walkSpeed = 3.35
export const sprintSpeed = 6.45
export const simulationStep = 1 / 120
const gravity = 24

export function damp(current: number, target: number, rate: number, dt: number) {
  return target + (current - target) * Math.exp(-rate * dt)
}

export function dampAngle(current: number, target: number, rate: number, dt: number) {
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current))
  return current + difference * (1 - Math.exp(-rate * dt))
}

export function createPlayerMotor() {
  const position: Position = { ...spawn }
  let vx = 0, vy = 0, vz = 0
  let remainder = 0
  const pose = { x: spawn.x, y: spawn.y, z: spawn.z, yaw: -0.08, speed: 0, distance: 0, contact: '' }

  function recover() {
    Object.assign(position, spawn)
    Object.assign(pose, { ...spawn, yaw: -0.08, speed: 0, contact: '' })
    vx = vy = vz = remainder = 0
  }

  function valid(point: Position, gateOpen: boolean) {
    return [point.x, point.y, point.z].every(Number.isFinite) && point.y > -0.42 && point.y < 7 && occupies(point, maxStep, gateOpen)
  }

  function relocate(point: Position, gateOpen = false) {
    if (!valid(point, gateOpen)) {
      recover()
      return false
    }
    Object.assign(position, point)
    Object.assign(pose, { ...point, speed: 0, contact: '' })
    vx = vy = vz = remainder = 0
    return true
  }

  function tick(dt: number, move: MoveIntent, cameraYaw: number, gateOpen: boolean, extraSolids: readonly Solid[]) {
    const amount = Math.max(1, Math.hypot(move.right, move.forward))
    const right = move.right / amount
    const forward = move.forward / amount
    const topSpeed = move.sprint ? sprintSpeed : walkSpeed
    const targetX = (right * Math.cos(cameraYaw) - forward * Math.sin(cameraYaw)) * topSpeed
    const targetZ = (-right * Math.sin(cameraYaw) - forward * Math.cos(cameraYaw)) * topSpeed
    const rate = right || forward ? 10 : 13
    vx = damp(vx, targetX, rate, dt)
    vz = damp(vz, targetZ, rate, dt)
    const supported = Math.abs(position.y - groundAt(position.x, position.z, position.y + 0.01)) < 0.025
    const horizontal = slideCapsule(position, vx * dt, vz * dt, supported ? maxStep : 0, gateOpen, extraSolids)
    const dx = horizontal.x - position.x
    const dz = horizontal.z - position.z
    const traversed = Math.hypot(dx, dz)
    const support = groundAt(horizontal.x, horizontal.z, position.y + (supported ? maxStep : 0.02))
    vy -= gravity * dt
    let y = position.y + vy * dt
    if (y <= support) {
      y = support
      vy = 0
    }
    const next = { x: horizontal.x, y, z: horizontal.z }
    if (!valid(next, gateOpen)) {
      recover()
      return
    }
    Object.assign(position, next)
    pose.distance += traversed
    if (horizontal.contact) pose.contact = horizontal.contact
    pose.speed = damp(pose.speed, traversed / dt, 12, dt)
    if (traversed > 0.0012) pose.yaw = dampAngle(pose.yaw, Math.atan2(-dx, -dz), 13, dt)
  }

  function advance(elapsed: number, move: MoveIntent, cameraYaw: number, gateOpen = false, extraSolids: readonly Solid[] = []) {
    const dt = Math.max(0, Math.min(elapsed, 0.12))
    remainder += dt
    while (remainder >= simulationStep) {
      remainder -= simulationStep
      tick(simulationStep, move, cameraYaw, gateOpen, extraSolids)
    }
    pose.x = position.x
    pose.z = position.z
    pose.y = damp(pose.y, position.y, 25, dt)
  }

  function stop() {
    vx = vy = vz = remainder = 0
    pose.speed = 0
  }

  return { position, pose, advance, relocate, stop }
}
