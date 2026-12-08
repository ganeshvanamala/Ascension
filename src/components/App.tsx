import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { journey } from '../state/journey'
import { Arrival } from '../ui/Arrival'
import { Landing } from '../ui/Landing'
import { EngravedFrame, EntranceEffects } from '../ui/Ornaments'
import { PortfolioView } from '../ui/PortfolioView'
import { PortfolioDashboard } from '../ui/PortfolioDashboard'
import { useReducedMotion } from '../utils/useReducedMotion'
import { checkWorldGraphics } from '../utils/webgl'
import type { GraphicsTier } from '../utils/webgl'
import { WorldBoundary } from './WorldBoundary'
import { createWorldInput } from '../world/input'
import { useSoundscape } from '../audio/useSoundscape'

const JourneyCanvas = lazy(() => import('../scenes/JourneyCanvas'))
const isPortfolio = () => /^#portfolio(?:-|$)/.test(window.location.hash)

function Entrance({ onFailure }: { onFailure: () => void }) {
  const phase = useStore(journey, (state) => state.phase)
  const run = useStore(journey, (state) => state.sceneRun)
  const ready = useStore(journey, (state) => state.worldReady)
  const summaryOpen = useStore(journey, (state) => state.summaryOpen)
  const claimed = useStore(journey, (state) => state.claimedOrbIds.length)
  const reduced = useReducedMotion(useStore(journey, (state) => state.motion))
  const [graphics, setGraphics] = useState<GraphicsTier | null>(null)
  const [input] = useState(createWorldInput)
  const sound = useSoundscape()
  const audioControl = sound.available && <button className="sound-control" type="button" aria-label="Ambient sound"
    aria-pressed={sound.enabled} onClick={sound.toggle}><span aria-hidden="true" />Sound</button>
  const capability = useRef<{ tier: GraphicsTier | null } | null>(null)
  const surface = useRef<HTMLElement>(null)
  const mountWorld = useCallback((requested: boolean) => {
    capability.current ??= { tier: checkWorldGraphics() }
    if (capability.current.tier) setGraphics(capability.current.tier)
    else if (requested) onFailure()
  }, [onFailure])

  useEffect(() => {
    if (phase === 'preparing') {
      mountWorld(true)
    } else if (phase === 'landing' && !reduced && !graphics) {
      const warmup = window.setTimeout(() => mountWorld(false), 360)
      return () => window.clearTimeout(warmup)
    }
  }, [phase, reduced, mountWorld, graphics])

  useEffect(() => {
    if (phase !== 'landing') return
    surface.current?.removeAttribute('style')
  }, [phase])

  return (
    <main ref={surface} className={`entrance entrance--${phase}${summaryOpen ? ' entrance--summary' : ''}`} data-scene-ready={ready} data-graphics={graphics ?? undefined}>
      <div className="still" aria-hidden="true"><div /></div>
      {graphics && (
        <div className="world" aria-hidden="true">
          <WorldBoundary key={run} onFailure={onFailure}>
            <Suspense fallback={null}>
              <JourneyCanvas surface={surface} run={run} reduced={reduced} graphics={graphics} phase={phase} input={input}
                onFailure={onFailure} setSoundZone={sound.setZone} />
            </Suspense>
          </WorldBoundary>
        </div>
      )}
      <div className="scene-shading" aria-hidden="true" />
      <EngravedFrame />
      {phase === 'arrival' ? (summaryOpen
        ? <PortfolioDashboard live={Boolean(graphics)} completed claimed={claimed} audioControl={audioControl}
            onContinue={() => journey.getState().continueExploring(run)}
            onRestart={() => { if (window.confirm('Restart the journey and clear all acquired essences?')) journey.getState().restart() }} />
        : <Arrival reduced={reduced} input={input} audioControl={audioControl} />
      ) : <Landing audioControl={audioControl} onBegin={() => {
        if (sound.enabled) sound.unlock()
        journey.getState().begin()
      }} />}
      {phase === 'crossing' && (
        <>
          <EntranceEffects />
          <button type="button" className="skip-button" onClick={() => journey.getState().arrive(run)}>Skip transition</button>
        </>
      )}
    </main>
  )
}

export function App() {
  const [portfolioOpen, setPortfolioOpen] = useState(isPortfolio)
  const [fallback, setFallback] = useState(false)

  useEffect(() => {
    function updateRoute() {
      const direct = isPortfolio()
      if (direct) journey.getState().leave()
      else setFallback(false)
      setPortfolioOpen(direct)
    }
    window.addEventListener('hashchange', updateRoute)
    return () => window.removeEventListener('hashchange', updateRoute)
  }, [])

  const openFallback = useCallback(() => {
    setFallback(true)
    setPortfolioOpen(true)
    window.location.hash = 'portfolio'
  }, [])

  return portfolioOpen ? <PortfolioView fallback={fallback} /> : <Entrance onFailure={openFallback} />
}
