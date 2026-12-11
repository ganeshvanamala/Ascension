import { createStore } from 'zustand/vanilla'
import { gateZ, bounds, stairTop } from '../../world/courtyard.ts'
import type { Position } from '../../world/courtyard.ts'
import { groundAt, maxStep, occupies } from '../../world/collision.ts'
import type { Solid } from '../../world/courtyard.ts'
import type { AvatarAppearance } from '../realm/accountData'

export const realmKeyRock = { x: -12.3, z: 19, radius: 2.16 }

export type Gait = 'idle' | 'walk' | 'run'
export type PosePacket = Position & { v: 1; session: string; seq: number; yaw: number; gait: Gait; visible: boolean }
export const realmEmotes = [
  { id: 'wave', icon: '👋', label: 'Royal wave', caption: 'Hello!' },
  { id: 'laugh', icon: '😂', label: 'Laugh', caption: 'Ha ha!' },
  { id: 'dance', icon: '🕺', label: 'Victory dance', caption: 'Look at me!' },
  { id: 'cheer', icon: '🎉', label: 'Celebrate', caption: 'Huzzah!' },
  { id: 'oops', icon: '😵‍💫', label: 'Dizzy', caption: 'Oops!' },
  { id: 'shrug', icon: '🤷', label: 'Shrug', caption: 'Who, me?' },
  { id: 'nap', icon: '😴', label: 'Tiny nap', caption: 'AFK-ish' },
] as const
export type RealmEmoteId = typeof realmEmotes[number]['id']
export type RealmEmoteState = { id: RealmEmoteId; at: number }
export type RealmSeeker = {
  id: string; session?: string; username: string; name: string; avatar: AvatarAppearance; published: boolean; offline: boolean; position?: Position;
}

export const realmWorld = createStore<{ seekers: readonly RealmSeeker[]; local: AvatarAppearance | null; localId: string | null; emotes: Readonly<Record<string, RealmEmoteState>> }>(
  () => ({ seekers: [], local: null, localId: null, emotes: {} }),
)
export const remotePoses = new Map<string, { packet: PosePacket; at: number }>()
export const localPose = { position: { x: 0, y: 0, z: 15 }, yaw: 0, gait: 'idle' as Gait, visible: false }

export function isRealmEmoteId(value: unknown): value is RealmEmoteId {
  return typeof value === 'string' && realmEmotes.some(emote => emote.id === value)
}

export function showRealmEmote(userId: string, id: RealmEmoteId) {
  realmWorld.setState(state => ({ emotes: { ...state.emotes, [userId]: { id, at: performance.now() } } }))
}

export function readEmote(value: unknown, session: string): RealmEmoteId | null {
  if (!value || typeof value !== 'object') return null
  const packet = value as { v?: unknown; session?: unknown; id?: unknown }
  return packet.v === 1 && packet.session === session && isRealmEmoteId(packet.id) ? packet.id : null
}

export function realmAvatarSolids(): Solid[] {
  const now = performance.now()
  return realmWorld.getState().seekers.flatMap(person => {
    const sample = remotePoses.get(person.id)
    const target = person.offline ? person.position : sample && sample.packet.visible && now - sample.at < 2500 ? sample.packet : undefined
    return target ? [{ kind: 'round' as const, id: `seeker-${person.id}`, x: target.x, y: target.y, z: target.z, radius: 0.48, bottom: target.y, top: target.y + 1.86 }] : []
  })
}

export function isCourtyard(position: Position) {
  return position.x > bounds.minX && position.x < bounds.maxX && position.z > gateZ + 0.62 && position.z < bounds.maxZ
    && position.y >= -0.2 && position.y <= stairTop + 0.6
}

export function readPose(value: unknown, session: string): PosePacket | null {
  if (!value || typeof value !== 'object') return null
  const packet = value as Partial<PosePacket>
  const { v, seq, x, y, z, yaw, gait, visible } = packet
  if (v !== 1 || packet.session !== session || typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 0 ||
    typeof x !== 'number' || typeof y !== 'number' || typeof z !== 'number' || typeof yaw !== 'number' ||
    ![x,y,z,yaw].every(Number.isFinite) || Math.abs(yaw) > Math.PI * 2 ||
    (gait !== 'idle' && gait !== 'walk' && gait !== 'run') || typeof visible !== 'boolean') return null
  const position = { x, y, z }
  if (!isCourtyard(position)) return null
  const ground = groundAt(x, z, y + 0.35)
  if (Math.abs(y - ground) > 0.62 || !occupies({ x, y: ground, z }, maxStep, true)) return null
  return { v, session, seq, x, y: ground, z, yaw, gait, visible }
}

// Authored positions stay outside the approach path and the courtyard's solid props.
const npcSpots: readonly [number, number][] = [
  [-12.7,13.6], [12.2,12.2], [-18.2,16.3], [17.8,16.2], [-13.9,25.4], [12.3,26.6],
  [-17.8,27.1], [18.8,24.7], [-10.5,9.6], [10.7,9.8], [-15.8,15.1], [16.8,13.1],
]

function hash(value: string) {
  let total = 0
  for (const character of value) total = (Math.imul(total, 33) + character.charCodeAt(0)) >>> 0
  return total
}

export function placeOffline(people: readonly RealmSeeker[], session: string) {
  const preferred = hash(session) % npcSpots.length
  const available = [...npcSpots.slice(preferred), ...npcSpots.slice(0, preferred)]
    .filter(([x,z]) => occupies({ x, y: groundAt(x, z), z }))
  return [...people].sort((a,b) => a.id.localeCompare(b.id)).slice(0, Math.min(8, available.length)).map(person => {
    const [x,z] = available.splice(hash(person.id) % available.length, 1)[0]
    return { ...person, position: { x, y: groundAt(x, z), z } }
  })
}

export function nearbySeeker(position: Position, now: number) {
  let nearest: RealmSeeker | undefined
  let distance = 2.2
  for (const person of realmWorld.getState().seekers) {
    if (!person.published) continue
    const sample = remotePoses.get(person.id)
    const target = person.offline ? person.position
      : sample && sample.packet.visible && now - sample.at < 2500 ? sample.packet : undefined
    if (!target || Math.abs(target.y - position.y) > 1.4) continue
    const range = Math.hypot(target.x - position.x, target.z - position.z)
    if (range < distance) { distance = range; nearest = person }
  }
  return nearest && { id: nearest.id, name: nearest.username || nearest.name }
}
