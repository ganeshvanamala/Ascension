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
import { refreshPublishedPortfolio } from '../content/publishedPortfolio'
import { realmUi } from '../features/realm/realmUi'
import type { RealmPanel } from '../features/realm/realmUi'
import { OnlineRealmHud } from '../features/realm/OnlineRealmHud'
import { RealmOnboarding } from '../features/realm/RealmOnboarding'
import { RealmReturnLink } from '../features/realm/RealmReturnLink'
import '../features/realm/realm.css'

const JourneyCanvas = lazy(() => import('../scenes/JourneyCanvas'))
const RealmPortal = lazy(() => import('../features/realm/RealmPortal'))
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
            onReplay={() => journey.getState().replayAscension(run)}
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
  const panel = useStore(realmUi, state => state.panel)

  useEffect(() => {
    const refresh = () => { if (!document.hidden) void refreshPublishedPortfolio() }
    refresh()
    window.addEventListener('focus', refresh)
    const timer = window.setInterval(refresh, 45_000)
    return () => { window.removeEventListener('focus', refresh); window.clearInterval(timer) }
  }, [])

  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    const fragment = new URLSearchParams(window.location.hash.slice(1))
    const kind = query.get('auth') ?? fragment.get('type') ?? ''
    if (['verify','recovery','invite','signup','oauth'].includes(kind) || query.has('code')) {
      realmUi.setState({ panel: 'account', recovery: kind === 'recovery' || kind === 'invite' })
    }
    if (query.get('realm') === 'return') {
      try { sessionStorage.setItem('ascension.enter-realm', 'yes') } catch { /* The account panel remains available without session storage. */ }
      realmUi.setState({ panel: 'account' })
      query.delete('realm')
      const clean = `${location.pathname}${query.toString() ? `?${query}` : ''}${location.hash}`
      history.replaceState(history.state, '', clean)
    }
  }, [])

  useEffect(() => {
    function updateRoute() {
      const direct = isPortfolio()
      if (direct) {
        journey.getState().leave()
        realmUi.setState({ panel: null, target: null })
      }
      else setFallback(false)
      setPortfolioOpen(direct)
    }
    window.addEventListener('hashchange', updateRoute)
    return () => window.removeEventListener('hashchange', updateRoute)
  }, [])

  useEffect(() => {
    let previous = realmUi.getState().panel
    let restoring = false
    const unsubscribe = realmUi.subscribe(next => {
      if (!restoring && next.panel && !previous) {
        history.pushState({ ascensionRealmPanel: next.panel, target: next.target }, '', location.href)
      }
      previous = next.panel
    })
    const onHistory = (event: PopStateEvent) => {
      const route = event.state as { ascensionRealmPanel?: string; target?: string | null } | null
      restoring = true
      if (route?.ascensionRealmPanel && ['key', 'account', 'creator', 'profile', 'meet', 'help', 'friends'].includes(route.ascensionRealmPanel)) {
        realmUi.setState({ panel: route.ascensionRealmPanel as RealmPanel, target: route.target ?? null })
      } else realmUi.setState({ panel: null, target: null })
      restoring = false
      previous = realmUi.getState().panel
    }
    window.addEventListener('popstate', onHistory)
    return () => { unsubscribe(); window.removeEventListener('popstate', onHistory) }
  }, [])

  useEffect(() => journey.subscribe((next, previous) => {
    if (next.phase === 'landing' && previous.phase !== 'landing' && realmUi.getState().online) {
      void import('../features/multiplayer/onlineRealm').then(({ stopOnline }) => stopOnline())
    }
  }), [])

  const openFallback = useCallback(() => {
    setFallback(true)
    setPortfolioOpen(true)
    window.location.hash = 'portfolio'
  }, [])

  return <>
    {portfolioOpen ? <PortfolioView fallback={fallback} /> : <Entrance onFailure={openFallback} />}
    <RealmReturnLink />
    <OnlineRealmHud />
    <RealmOnboarding />
    {panel && <Suspense fallback={null}><RealmPortal /></Suspense>}
  </>
}
