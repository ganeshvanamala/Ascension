import { createStore } from 'zustand/vanilla'

const discoveryKey = 'ascension.realm-key'
export const realmAvailableHere = typeof location === 'undefined' || /^\/(?:ganeshvanamala\/?)?$/.test(location.pathname)

function foundKey() {
  try { return localStorage.getItem(discoveryKey) === 'found' }
  catch { return false }
}

export type RealmPanel = 'key' | 'account' | 'creator' | 'profile' | 'meet'

export const realmUi = createStore<{
  discovered: boolean
  panel: RealmPanel | null
  nearby: { id: string; name: string } | null
  keyNearby: boolean
  target: string | null
  online: boolean
  identity: { username: string; admin: boolean } | null
  entryStartedAt: number | null
  notice: string
  recovery: boolean
}>(() => ({ discovered: foundKey(), panel: null, nearby: null, keyNearby: false, target: null, online: false, identity: null, entryStartedAt: null, notice: '', recovery: false }))

export function discoverRealmKey() {
  if (!realmAvailableHere) return
  try { localStorage.setItem(discoveryKey, 'found') } catch { /* Keep discovery for this visit. */ }
  realmUi.setState({ discovered: true, panel: 'key' })
}

export function interactRealm() {
  const { nearby, keyNearby, panel } = realmUi.getState()
  if (panel || !realmAvailableHere) return false
  if (keyNearby) { discoverRealmKey(); return true }
  if (nearby) { realmUi.setState({ panel: 'meet', target: nearby.id }); return true }
  return false
}
