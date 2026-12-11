import assert from 'node:assert/strict'
import test from 'node:test'
import { placeOffline, readEmote, readPose } from '../src/features/multiplayer/realmWorld.ts'
import type { RealmSeeker } from '../src/features/multiplayer/realmWorld.ts'
import { occupies } from '../src/world/collision.ts'
import { httpsUrl, replaceMedia, storagePaths } from '../src/services/documents.ts'
import { importResume, resumePageText } from '../src/features/realm/resumeImport.ts'
import type { SeekerProfile } from '../src/features/realm/accountData.ts'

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

test('Realm emotes accept only known reactions from the current private channel session', () => {
  const packet = { v: 1, session: 'session-a', id: 'wave' }
  assert.equal(readEmote(packet, 'session-a'), 'wave')
  assert.equal(readEmote({ ...packet, id: 'not-an-emote' }, 'session-a'), null)
  assert.equal(readEmote(packet, 'session-b'), null)
  assert.equal(readEmote({ ...packet, v: 2 }, 'session-a'), null)
})

test('offline placements are unique, stable within a session and clear of scenery and the main path', () => {
  const profiles: RealmSeeker[] = Array.from({ length: 8 }, (_, index) => ({
    id: `profile-${index}`, username: `seeker_${index}`, name: `Seeker ${index}`, published: true, offline: true,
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
const draft: SeekerProfile = { displayName: 'Manual Name', headline: '', bio: 'Original summary', organization: '', aspirations: '',
  github: '', linkedin: '', photo: '', education: [], projects: [], experience: [], skills: ['TypeScript'], achievements: [], leadership: [], links: [] }

test('student résumé adds individual education and project records without overwriting manual text or duplicating imports', () => {
  const proposed = { ...draft, displayName: 'Extracted Name', bio: 'AI summary', education: ['Example University', 'Example Academy'],
    projects: ['Inventory Tool'], skills: ['typescript', 'React'], entryDetails: {
      education: [{ degree: 'BSc', grade: '9.2/10' }, { degree: 'Diploma' }], projects: [{ technologies: 'React, SQLite' }],
    } }
  const fields = ['displayName','bio','education','projects','skills'] as const
  const first = importResume(draft, proposed, fields, false)
  assert.equal(first.displayName, 'Manual Name')
  assert.equal(first.bio, 'Original summary')
  assert.deepEqual(first.education, proposed.education)
  assert.equal(first.entryDetails?.education?.[0].grade, '9.2/10')
  assert.deepEqual(first.skills, ['TypeScript', 'React'])
  assert.deepEqual(importResume(first, proposed, fields, false), first)
  assert.equal(importResume(first, proposed, ['displayName'], true).displayName, 'Extracted Name')
})

test('professional résumé keeps distinct roles and preserves existing details unless replacement is chosen', () => {
  const current = { ...draft, experience: ['Example Company'], entryDetails: { experience: [{ role: 'Engineer', startDate: '2020', impact: 'Manual result' }] } }
  const proposal = { ...draft, experience: ['Example Company', 'Example Company'], entryDetails: { experience: [
    { role: 'Engineer', startDate: '2020', impact: 'Updated result', endDate: '2022' }, { role: 'Lead', startDate: '2022' },
  ] } }
  const merged = importResume(current, proposal, ['experience'], false)
  assert.equal(merged.experience.length, 2)
  assert.equal(merged.entryDetails?.experience?.[0].impact, 'Manual result')
  assert.equal(merged.entryDetails?.experience?.[0].endDate, '2022')
  assert.equal(merged.entryDetails?.experience?.[1].role, 'Lead')
})

test('PDF fragments retain column order and preserve full-width headings', () => {
  const part = (str: string, x: number, y: number, width = 85) => ({ str, transform: [1,0,0,1,x,y], width })
  assert.equal(resumePageText([
    part('Taylor Example', 32, 740, 480), part('Skills', 30, 700), part('Experience', 320, 700),
    part('TypeScript', 30, 680), part('Example Company', 320, 680), part('SQL', 30, 660), part('2020–2025', 320, 660),
  ], 600), 'Taylor Example\nSkills\nTypeScript\nSQL\nExperience\nExample Company\n2020–2025')
  assert.equal(resumePageText([part('Engineer', 30, 700), part('2020–2025', 460, 700),part('Example Company', 30, 680)], 600), 'Engineer 2020–2025\nExample Company')
})
