import assert from 'node:assert/strict'
import test from 'node:test'
import { placeOffline, readPose } from '../src/features/multiplayer/realmWorld.ts'
import type { RealmSeeker } from '../src/features/multiplayer/realmWorld.ts'
import { occupies } from '../src/world/collision.ts'
import { httpsUrl, replaceMedia, storagePaths } from '../src/services/documents.ts'

test('Realm pose packets are scoped to the server roster session and bounded by the courtyard', () => {
  const movement = { v: 1, session: 'session-a', seq: 10, x: 0, y: 0, z: 16, yaw: 0.2, gait: 'walk', visible: true }
  assert.deepEqual(readPose(movement, 'session-a'), movement)
  assert.equal(readPose(movement, 'session-b'), null)
  assert.equal(readPose({ ...movement, z: -30 }, 'session-a'), null)
  assert.equal(readPose({ ...movement, x: Number.NaN }, 'session-a'), null)
  assert.equal(readPose({ ...movement, y: 25 }, 'session-a'), null)
  assert.equal(readPose({ ...movement, x: -12.3, z: 19 }, 'session-a'), null)
  assert.equal(readPose({ ...movement, gait: 'teleport' }, 'session-a'), null)
})

test('offline placements are unique, stable within a session and clear of scenery and the main path', () => {
  const profiles: RealmSeeker[] = Array.from({ length: 8 }, (_, index) => ({
    id: `profile-${index}`, name: `Seeker ${index}`, published: true, offline: true,
    avatar: { name: '', robe: '#443344', cloak: '#223344', accent: 'gold', preset: 'pilgrim' },
  }))
  const placed = placeOffline(profiles, 'session-a')
  assert.equal(placed.length, 8)
  assert.deepEqual(placed, placeOffline(profiles, 'session-a'))
  assert.equal(new Set(placed.map(({ position }) => `${position?.x},${position?.z}`)).size, 8)
  for (const { position } of placed) assert.ok(position && Math.abs(position.x) > 8.7 && occupies(position))
})

test('published documents reject unsafe links and resolve only allowed Storage references', () => {
  assert.equal(httpsUrl('javascript:alert(1)'), undefined)
  assert.equal(httpsUrl('https://alice:password@example.com/'), undefined)
  assert.equal(httpsUrl('https://example.com/a'), 'https://example.com/a')
  const path = '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.png'
  const document = { media: [{ src: `storage:${path}` }, { src: 'storage:../../outside' }] }
  assert.deepEqual(storagePaths(document), [path])
  assert.deepEqual(replaceMedia(document, new Map([[path, 'https://example.com/signed']])),
    { media: [{ src: 'https://example.com/signed' }, { src: '' }] })
})
