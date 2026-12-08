import { useCallback, useEffect, useRef, useState } from 'react'
import { journey } from '../state/journey'
import { createSoundscape } from './soundscape'
import type { SoundZone } from './soundscape'

const soundKey = 'ascension.ambience'

function savedSound() {
  try { return localStorage.getItem(soundKey) === 'on' }
  catch { return false }
}

export function useSoundscape() {
  const [enabled, setEnabled] = useState(savedSound)
  const [available, setAvailable] = useState(() => typeof AudioContext !== 'undefined')
  const audio = useRef<ReturnType<typeof createSoundscape> | null>(null)
  const zone = useRef<SoundZone>('courtyard')

  const close = useCallback(() => {
    const current = audio.current
    audio.current = null
    if (current) void current.context.close().catch(() => {})
  }, [])

  const unlock = useCallback(() => {
    if (!available || document.hidden) return
    try {
      const current = audio.current ??= createSoundscape()
      current.setZone(zone.current)
      void current.play().catch(() => {
        if (audio.current === current) close()
      })
    } catch {
      close()
      setAvailable(false)
    }
  }, [available, close])

  const setZone = useCallback((next: SoundZone) => {
    if (zone.current === next) return
    zone.current = next
    audio.current?.setZone(next)
  }, [])

  function toggle() {
    const next = !enabled
    setEnabled(next)
    try { localStorage.setItem(soundKey, next ? 'on' : 'off') } catch { /* Session-only preference. */ }
    if (next) unlock()
    else close()
  }

  useEffect(() => {
    function visibility() {
      const current = audio.current
      if (!current) return
      if (document.hidden) void current.context.suspend().catch(() => {})
      else void current.play().catch(() => {})
    }
    document.addEventListener('visibilitychange', visibility)
    const unsubscribe = journey.subscribe(({ sequence, phase }, previous) => {
      if (phase !== 'arrival') setZone('courtyard')
      if (sequence === previous.sequence || audio.current?.context.state !== 'running') return
      if (sequence === 'blessing' || sequence === 'door' || sequence === 'essence-claim' || sequence === 'ascension') {
        audio.current.cue(sequence)
      }
    })
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      unsubscribe()
      close()
    }
  }, [close, setZone])

  return { enabled, available, toggle, unlock, setZone }
}
