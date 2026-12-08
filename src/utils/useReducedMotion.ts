import { useSyncExternalStore } from 'react'
import type { MotionPreference } from '../state/persistence'

const query = '(prefers-reduced-motion: reduce)'

function subscribe(listener: () => void) {
  const preference = window.matchMedia(query)
  preference.addEventListener('change', listener)
  return () => preference.removeEventListener('change', listener)
}

function systemPreference() {
  return window.matchMedia(query).matches
}

export function useReducedMotion(preference: MotionPreference) {
  const systemReduced = useSyncExternalStore(subscribe, systemPreference)
  return preference === 'system' ? systemReduced : preference === 'reduced'
}
