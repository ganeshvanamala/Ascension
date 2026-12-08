import { essences, findEssence } from '../content/essences.ts'
import type { EssenceId } from '../content/essences.ts'

export const checkpoints = ['new', 'courtyard', 'guardian-briefed', 'doors-open', 'palace-entered', 'chamber'] as const
export type Checkpoint = typeof checkpoints[number]
export type MotionPreference = 'system' | 'full' | 'reduced'
export type JourneySave = { checkpoint: Checkpoint; tutorialCompleted?: true; chamberRevealed?: true; claimedOrbIds?: readonly EssenceId[]; ascensionCompleted?: true }

export const journeyKey = 'ascension.journey'
export const settingsKey = 'ascension.settings'
const journeyVersion = 5
const settingsVersion = 1

export function gateIsOpen(checkpoint: Checkpoint) {
  return checkpoint === 'doors-open' || checkpoint === 'palace-entered' || checkpoint === 'chamber'
}

type StoragePort = Pick<Storage, 'getItem' | 'setItem'>
type ReadResult<T> = { value: T; issue?: 'unavailable' | 'corrupt' | 'newer' }

export const storage: StoragePort = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
}

function read<T>(port: StoragePort, key: string, version: number, fallback: T, validate: (value: unknown, savedVersion: unknown) => value is T): ReadResult<T> {
  let raw: string | null
  try {
    raw = port.getItem(key)
  } catch {
    return { value: fallback, issue: 'unavailable' }
  }
  if (raw === null) return { value: fallback }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed === 'object' && parsed !== null && 'version' in parsed) {
      if (typeof parsed.version === 'number' && parsed.version > version) return { value: fallback, issue: 'newer' }
      if ('value' in parsed && validate(parsed.value, parsed.version)) return { value: parsed.value }
    }
  } catch {
    // A malformed snapshot is recoverable with the default state.
  }
  return { value: fallback, issue: 'corrupt' }
}

export function loadJourney(port = storage): ReadResult<JourneySave> {
  const save = read<JourneySave>(port, journeyKey, journeyVersion, { checkpoint: 'new' }, (value, version): value is JourneySave =>
    typeof value === 'object' && value !== null && 'checkpoint' in value &&
    checkpoints.some((checkpoint, index) => checkpoint === value.checkpoint &&
      (version === 1 ? index < 2 : version === 2 ? index < 5 : version === 3 || version === 4 || version === journeyVersion)) &&
    (!('tutorialCompleted' in value) || (value.checkpoint !== 'new' && value.tutorialCompleted === true)) &&
    (!('chamberRevealed' in value) || ((version === 3 || version === 4 || version === journeyVersion) && value.checkpoint === 'chamber' && value.chamberRevealed === true)) &&
    (!('claimedOrbIds' in value) || ((version === 4 || version === journeyVersion) && Array.isArray(value.claimedOrbIds))) &&
    (!('ascensionCompleted' in value) || (version === journeyVersion && value.ascensionCompleted === true &&
      value.checkpoint === 'chamber' && 'chamberRevealed' in value && value.chamberRevealed === true && 'claimedOrbIds' in value)),
  )
  if (save.value.claimedOrbIds) {
    const ids: readonly unknown[] = save.value.claimedOrbIds
    const claimedOrbIds = save.value.chamberRevealed ? [...new Set(ids.flatMap((id) => {
      const essence = typeof id === 'string' ? findEssence(id) : undefined
      return essence ? [essence.id] : []
    }))] : []
    return { ...save, value: { ...save.value, claimedOrbIds, ascensionCompleted: claimedOrbIds.length === essences.length ? save.value.ascensionCompleted : undefined } }
  }
  return save
}

export function loadMotion(port = storage): ReadResult<MotionPreference> {
  return read<MotionPreference>(port, settingsKey, settingsVersion, 'system', (value, version): value is MotionPreference =>
    version === settingsVersion && (value === 'system' || value === 'full' || value === 'reduced'),
  )
}

export function writeSave(port: StoragePort, key: string, value: JourneySave | MotionPreference): boolean {
  const version = key === journeyKey ? journeyVersion : settingsVersion
  try {
    const current = port.getItem(key)
    if (current) {
      try {
        const parsed: unknown = JSON.parse(current)
        if (typeof parsed === 'object' && parsed !== null && 'version' in parsed &&
          typeof parsed.version === 'number' && parsed.version > version) return false
      } catch {
        // An explicit state change can replace data that could not be parsed.
      }
    }
    port.setItem(key, JSON.stringify({ version, value }))
    return true
  } catch {
    return false
  }
}

