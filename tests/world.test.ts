import assert from 'node:assert/strict'
import test from 'node:test'
import { cameraClearance, canTraverse, groundAt, occupies, playerRadius, slideCapsule } from '../src/world/collision.ts'
import { bounds, courtyardRocks, doorApproach, guardianDestination, insideThreshold, sentinels, solids, spawn, stairTop, vestibuleSpawn } from '../src/world/courtyard.ts'
import { createFollowCamera } from '../src/world/followCamera.ts'
import { atGuardian, routeToDestination, routeToGuardian, routeToNearbyOrb } from '../src/world/guidance.ts'
import { createWorldInput } from '../src/world/input.ts'
import { createExploration, interactionAt, inChamber, inVestibule } from '../src/world/exploration.ts'
import { altarApproach, chamber, chamberColumns, chamberEntrance, chamberWalls, pedestals } from '../src/world/chamber.ts'
import { ascensionFrame } from '../src/world/ascension.ts'
import { createPlayerMotor, sprintSpeed, walkSpeed } from '../src/world/playerMotor.ts'
import type { MoveIntent } from '../src/world/playerMotor.ts'

const idle = { right: 0, forward: 0, sprint: false }
const forward = { ...idle, forward: 1 }
const sprint = { ...forward, sprint: true }

function move(player: ReturnType<typeof createPlayerMotor>, seconds: number, move: MoveIntent, yaw = 0, hz = 60) {
  for (let frame = 0; frame < Math.round(seconds * hz); frame++) player.advance(1 / hz, move, yaw)
}

test('walk, sprint, all axes, diagonal normalization, camera basis, and frame rates', () => {
  const slow = createPlayerMotor(), quick = createPlayerMotor(), angled = createPlayerMotor(), rotated = createPlayerMotor()
  move(slow, 1, forward, 0, 30)
  move(quick, 1, sprint, 0, 144)
  move(angled, 1, { ...forward, right: 1 }, 0, 60)
  move(rotated, 1, forward, Math.PI / 2)
  assert.ok(Math.abs(slow.pose.speed - walkSpeed) < 0.06)
  assert.ok(Math.abs(quick.pose.speed - sprintSpeed) < 0.1)
  assert.ok(quick.pose.distance > slow.pose.distance * 1.8)
  assert.ok(Math.abs(angled.pose.distance - slow.pose.distance) < 0.035)
  assert.ok(angled.position.x > spawn.x + 2 && angled.position.z < spawn.z - 2)
  assert.ok(rotated.position.x < spawn.x - 2.9 && Math.abs(rotated.position.z - spawn.z) < 0.001)
  for (const [right, advance] of [[0, -1], [1, 0], [-1, 0], [-1, -1], [1, -1], [-1, 1]]) {
    const player = createPlayerMotor()
    move(player, 0.5, { ...idle, right, forward: advance })
    if (right) assert.equal(Math.sign(player.position.x - spawn.x), Math.sign(right))
    if (advance) assert.equal(Math.sign(spawn.z - player.position.z), Math.sign(advance))
  }
  move(slow, 0.7, idle)
  assert.ok(slow.pose.speed < 0.01)
})

test('sprints up each tread, stops at the closed door, and follows the stairs down', () => {
  const player = createPlayerMotor()
  assert.ok(player.relocate({ x: 0, y: 0, z: -3 }))
  const heights: number[] = []
  for (let step = 0; step < 110; step++) {
    player.advance(1 / 60, sprint, 0)
    heights.push(player.position.y)
  }
  assert.ok(new Set(heights).size >= 12)
  assert.equal(player.position.y, stairTop)
  assert.ok(player.position.z >= -10.9 && player.position.z < -10.6, JSON.stringify(player.position))
  move(player, 2.2, { ...sprint, forward: -1 })
  assert.ok(player.position.z > -3)
  assert.equal(player.position.y, 0)
})

test('continuous collision prevents a sprint from tunnelling and slides along a wall', () => {
  const statue = sentinels[1]
  const stopped = slideCapsule({ x: statue.x, y: 0, z: statue.z + 5 }, 0, -15, 0)
  assert.ok(stopped.z >= statue.z + 2.17 * statue.scale / 2 + playerRadius)
  const sliding = slideCapsule({ x: statue.x - 4.2, y: 0, z: statue.z + 1.8 }, 3.5, -0.9, 0)
  assert.ok(sliding.x < statue.x - 2.68 && sliding.z < statue.z + 1.01)
  const rock = courtyardRocks[0]
  const rockImpact = slideCapsule({ x: rock.x, y: 0, z: rock.z + 3 }, 0, -8, 0)
  assert.ok(rockImpact.z > rock.z + rock.scale * 0.95 + playerRadius)
  const edge = slideCapsule({ x: 6, y: 0, z: 29 }, 0, 25, 0)
  assert.ok(edge.z < bounds.maxZ)
  const wall = slideCapsule({ x: 19.5, y: 0, z: 25 }, 9, -0.5, 0)
  assert.ok(wall.x < bounds.maxX && wall.z < 24.54)
})

test('invalid positions restore spawn and valid elevated positions are pulled to the ground', () => {
  const player = createPlayerMotor()
  for (const position of [{ x: Infinity, y: 0, z: 0 }, { x: 0, y: -5, z: 9 }, { x: 0, y: 0, z: 70 }, { ...sentinels[0], y: 0 }]) {
    assert.equal(player.relocate(position), false)
    assert.deepEqual(player.position, spawn)
  }
  assert.ok(player.relocate({ x: 0, y: 1.7, z: 9 }))
  move(player, 0.9, idle)
  assert.equal(player.position.y, 0)
})

test('follow camera retracts near a solid, restores distance, and clamps its pitch', () => {
  const camera = createFollowCamera()
  const nearStatue = { x: sentinels[1].x, y: 0, z: -3.1 }
  const direct = cameraClearance({ ...nearStatue, y: 1.31 }, { x: nearStatue.x, y: 3.4, z: 5.0 })
  assert.ok(direct > 0 && direct < 0.26)
  assert.equal(cameraClearance({ x: 0, y: 1.3, z: 12 }, { x: 0, y: 3, z: 20 }), 1)
  let view = camera.update(nearStatue, 0.12, false, false)
  assert.ok(view.distance < 2.7)
  camera.orbit(0, 9)
  for (let step = 0; step < 90; step++) view = camera.update(spawn, 1 / 60, false, false)
  assert.ok(view.distance > 7.15)
  assert.ok(view.pitch <= 0.69 && view.pitch > 0.66)
  assert.ok(view.eye.y > groundAt(view.eye.x, view.eye.z))
})

test('guidance reconnects from either side of the courtyard and its segments are clear', () => {
  for (const point of [spawn, { x: -15.5, z: 20 }, { x: 12.4, z: 12.4 }, { x: 5, z: 29 }, { x: 3, z: -7.8 }]) {
    assert.ok(occupies({ ...point, y: groundAt(point.x, point.z) }))
    const route = routeToGuardian(point)
    assert.ok(route.length >= 2, JSON.stringify(point))
    assert.deepEqual(route.at(-1), guardianDestination)
    assert.ok(route.slice(1).every((end, index) => canTraverse(route[index], end)))
  }
  assert.equal(atGuardian(spawn), false)
  assert.equal(atGuardian(guardianDestination), true)
  assert.ok(solids.some((solid) => solid.id === 'closed-door'))
})

test('keyboard, analog joystick, look and sprint reset cleanly', () => {
  const input = createWorldInput()
  input.stick(0.34, 0.55)
  input.sprint(true)
  assert.deepEqual(input.sample(0.016).move, { right: 0.34, forward: 0.55, sprint: true })
  input.key('KeyW', true)
  input.key('ArrowUp', true)
  assert.deepEqual(input.sample(0.016).move, { right: 0, forward: 1, sprint: true })
  input.look(0.4, 0.2)
  assert.equal(input.sample(0.016).horizontal, 0.4)
  assert.equal(input.sample(0.016).horizontal, 0)
  input.reset()
  assert.deepEqual(input.sample(0.016).move, idle)
})

test('inactivity enables the hint, movement clears it, and reaching the guardian settles guidance', () => {
  const input = createWorldInput()
  const world = createExploration()
  for (let frame = 0; frame < 200; frame++) world.update(0.1, input, true, false)
  assert.equal(world.state.guide, 'hint')
  input.key('KeyW', true)
  world.update(0.1, input, true, false)
  assert.equal(world.state.guide, 'en-route')
  input.reset()
  assert.ok(world.player.relocate(guardianDestination))
  world.update(0.1, input, true, false)
  assert.equal(world.state.guide, 'reached')
  assert.deepEqual(world.state.route, [])
})

test('the doorway exchanges the moving barrier for solid side leaves and opens a route through the vestibule', () => {
  const closed = slideCapsule(doorApproach, 0, -7, 0.25)
  assert.equal(closed.contact, 'closed-door')
  assert.equal(canTraverse(doorApproach, insideThreshold), false)
  assert.equal(canTraverse(doorApproach, insideThreshold, true), true)
  assert.ok(inVestibule(vestibuleSpawn))
  assert.ok(canTraverse(insideThreshold, chamberEntrance, true))
  assert.ok(inChamber({ ...chamberEntrance, y: stairTop }))
  assert.equal(slideCapsule(vestibuleSpawn, 9, 0, 0.25, true).contact, 'vestibule-wall-1')
  const world = createExploration()
  world.restore('palace-entered', false)
  assert.deepEqual(world.player.position, vestibuleSpawn)
  assert.equal(interactionAt(doorApproach, 'courtyard'), 'sealed-door')
  assert.equal(interactionAt(doorApproach, 'guardian-briefed'), 'open-door')
  assert.equal(interactionAt(doorApproach, 'doors-open'), null)
  assert.equal(interactionAt(guardianDestination, 'palace-entered'), 'guardian')
})

test('all seven orb approaches are reachable, and chamber solids block player and camera sweeps', () => {
  const floor = stairTop
  const start = { ...chamberEntrance, y: floor }
  const world = createExploration()
  world.restore('chamber', false)
  assert.deepEqual(world.player.position, start)
  const route = routeToNearbyOrb(start)
  assert.ok(route.length >= 2)
  const first = pedestals.find(({ approach }) => approach === route.at(-1))!
  assert.notEqual(routeToNearbyOrb(start, [first.essence.id]).at(-1), first.approach)
  assert.deepEqual(routeToNearbyOrb(start, pedestals.map(({ essence }) => essence.id)).at(-1), altarApproach)
  const altar = slideCapsule(start, 0, -30, 0.25, true)
  assert.equal(altar.contact, 'dormant-altar')
  assert.ok(altar.z > chamber.z + chamber.altarRadius + playerRadius)
  assert.equal(pedestals.length, 7)
  assert.equal(new Set(pedestals.map(({ essence }) => essence.id)).size, 7)
  assert.equal(new Set(pedestals.map(({ essence }) => essence.color)).size, 7)
  assert.equal(new Set(pedestals.map(({ essence }) => essence.symbol)).size, 7)
  for (const { essence, approach, x, z } of pedestals) {
    assert.equal(interactionAt({ ...approach, y: floor }, 'chamber'), essence.id)
    const path = routeToDestination(start, essence.id)
    assert.deepEqual(path.at(-1), approach)
    assert.ok(path.slice(1).every((point, index) => canTraverse(path[index], point, true)))
    assert.equal(slideCapsule({ ...approach, y: floor }, x - approach.x, z - approach.z, 0.25, true).contact, `pedestal-${essence.id}`)
  }
  assert.equal(interactionAt(start, 'chamber'), null)
  const wall = chamberWalls.find(({ index }) => index === 13)!
  const inside = { x: wall.x * 0.78, y: floor, z: chamber.z + (wall.z - chamber.z) * 0.78 }
  const outside = { x: wall.x * 1.16, y: floor, z: chamber.z + (wall.z - chamber.z) * 1.16 }
  assert.equal(slideCapsule(inside, outside.x - inside.x, outside.z - inside.z, 0.25, true).contact, 'chamber-wall-13')
  assert.ok(cameraClearance({ ...inside, y: 5 }, { ...outside, y: 5 }, 0.24, true) < 0.65)
  const column = chamberColumns[2]
  const dx = column.x * 0.12, dz = (column.z - chamber.z) * 0.12
  assert.equal(slideCapsule({ x: column.x - dx, z: column.z - dz, y: floor }, dx, dz, 0.25, true).contact, 'chamber-column-2')
})

test('the central altar has a safe interaction zone and Ascension returns the avatar to the floor', () => {
  const ids = pedestals.map(({ essence }) => essence.id)
  const near = { ...altarApproach, y: stairTop }
  assert.equal(interactionAt(near, 'chamber', ids.slice(0, -1)), null)
  assert.equal(interactionAt({ ...chamberEntrance, y: stairTop }, 'chamber', ids), null)
  assert.equal(interactionAt(near, 'chamber', ids), 'central-altar')
  assert.equal(interactionAt(near, 'chamber', ids, true), null)
  const world = createExploration()
  world.restore('chamber', false, true)
  assert.deepEqual(world.player.position, near)
  assert.equal(ascensionFrame(0, false).lift, 0)
  assert.ok(ascensionFrame(0.53, false).lift > 1)
  assert.equal(ascensionFrame(1, false).lift, 0)
  assert.equal(ascensionFrame(0.56, true).lift, 0)
  assert.equal(ascensionFrame(1, true).armor, 1)
})

test('the cinematic lock freezes player world position and clears transient input', () => {
  const world = createExploration()
  const input = createWorldInput()
  input.key('KeyW', true)
  world.update(0.1, input, false, false)
  const original = { ...world.player.position }
  world.update(0.1, input, false, false, 'courtyard', true)
  world.update(0.1, input, false, false, 'courtyard')
  assert.deepEqual(world.player.position, original)
  assert.equal(input.key('KeyE', true), false)
  assert.equal(input.key('KeyT', true), true)
})
