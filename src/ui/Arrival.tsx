import { useCallback, useEffect, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { useStore } from 'zustand'
import { journey } from '../state/journey'
import { Crest } from './Ornaments'
import { MotionControl } from './Landing'
import { WorldControls } from './WorldControls'
import type { WorldInput } from '../world/input'
import { GuardianDialogue } from './GuardianDialogue'
import { essences, findEssence } from '../content/essences'
import { awakeningRegions } from '../world/awakening'
import { SacredArchive } from './SacredArchive'
import { usePortfolio } from '../content/publishedPortfolio'
import { interactRealm, realmAvailableHere, realmUi } from '../features/realm/realmUi'

export function Arrival({ reduced, input, audioControl }: { reduced: boolean; input: WorldInput; audioControl: ReactNode }) {
  const { profile } = usePortfolio()
  const heading = useRef<HTMLHeadingElement>(null)
  const skipReveal = useRef<HTMLButtonElement>(null)
  const notice = useStore(journey, (state) => state.notice)
  const guide = useStore(journey, (state) => state.guide)
  const completed = useStore(journey, (state) => state.tutorialCompleted)
  const checkpoint = useStore(journey, (state) => state.checkpoint)
  const interaction = useStore(journey, (state) => state.interaction)
  const sequence = useStore(journey, (state) => state.sequence)
  const feedback = useStore(journey, (state) => state.feedback)
  const activeEssence = useStore(journey, (state) => state.activeEssence)
  const claimed = useStore(journey, (state) => state.claimedOrbIds)
  const awakening = useStore(journey, (state) => state.awakening)
  const ascended = useStore(journey, (state) => state.ascended)
  const run = useStore(journey, (state) => state.sceneRun)
  const realm = useStore(realmUi)
  const showTutorial = useRef(!completed).current
  const interact = useCallback(() => {
    if (journey.getState().interaction) journey.getState().interact(run)
    else interactRealm()
  }, [run])
  const closeDialogue = (finished: boolean) => journey.getState().closeDialogue(run, finished)
  useEffect(() => {
    if (!sequence) heading.current?.focus({ preventScroll: true })
    else if (sequence === 'door' || sequence === 'chamber-reveal' || sequence === 'ascension') skipReveal.current?.focus({ preventScroll: true })
  }, [sequence])
  useEffect(() => {
    if (!feedback) return
    const timeout = window.setTimeout(() => journey.getState().clearFeedback(run), 3100)
    return () => window.clearTimeout(timeout)
  }, [feedback, run])
  useEffect(() => {
    if (!awakening || sequence === 'essence-claim') return
    const timeout = window.setTimeout(() => journey.getState().clearAwakening(run, awakening), 2700)
    return () => window.clearTimeout(timeout)
  }, [awakening, run, sequence])
  const nearby = findEssence(interaction)
  const archive = findEssence(activeEssence)
  const acquired = findEssence(awakening)
  const count = claimed.length - (sequence === 'essence-claim' && !acquired ? 1 : 0)
  const complete = count === essences.length
  const objective = ascended ? 'Your Ascension is Complete' : checkpoint === 'chamber' ? (complete ? 'Approach the Central Altar' : 'Discover the Seven Sacred Essences') :
    checkpoint === 'palace-entered' ? 'Discover the Sacred Chamber' : checkpoint === 'courtyard' || sequence === 'blessing' ?
    'Approach the Ancient Guardian' : 'Enter the Sacred Palace'
  const hint = sequence === 'door' ? 'The palace doors are opening.' : ascended ? 'Explore the chamber, revisit the archives, or return to the courtyard.' :
    sequence === 'chamber-reveal' ? 'The Sacred Chamber is awakening.' : checkpoint === 'chamber' ?
    (complete ? 'All seven essences are awake. Follow the golden trail.' : 'Follow the trail or approach any pillar.') : sequence === 'blessing' ? 'The Ancient Guardian is releasing the seal.' :
    checkpoint === 'palace-entered' ? 'Follow the golden trail through the vestibule.' : checkpoint === 'courtyard' ?
    (guide === 'reached' ? 'You reached the Ancient Guardian.' : guide === 'hint' ? 'Follow the golden trail to the figure beside the palace doors.' : 'Follow the golden trail.') :
    checkpoint === 'guardian-briefed' ? 'Follow the golden trail to the palace doors.' : 'Walk through the open doorway.'
  if (sequence === 'ascension') return <div className={`arrival-ui ascension-ui${reduced ? ' ascension-ui--still' : ''}`}>
    <div className="ascension-veil" aria-hidden="true" />
    <div className="ascension-sound">{audioControl}</div>
    <section className="ascension-title" aria-label="Ascension" aria-live="polite">
      <p className="eyebrow">Seven Essences United</p>
      <h1>The Ascension</h1>
      <p className="ascension-subtitle">From Learner to Master</p>
      <h2>{profile.displayName.toUpperCase()}</h2>
      <p>Developer · Innovator · Leader</p>
      <blockquote>“Mastery is not the end of learning. It is the beginning of greater creation.”</blockquote>
      <p>{claimed.length}/{essences.length} Essences Awakened</p>
    </section>
    <button ref={skipReveal} type="button" className="touch-button chamber-skip"
      onClick={() => journey.getState().finishSequence(run, 'ascension')}>Skip Cinematic</button>
  </div>

  return (
    <div className={`arrival-ui${reduced ? ' arrival-ui--still' : ''}${sequence === 'dialogue' ? ' arrival-ui--dialogue' : ''}`}>
      {!sequence && !realm.panel && <WorldControls input={input} onInteract={interact} />}
      <header className="arrival-header">
        <a className="back-link" href="#" onClick={journey.getState().leave}>Entrance</a>
        <div className="world-preferences">{audioControl}<MotionControl /></div>
      </header>
      {realmAvailableHere && !sequence && ((!realm.online && realm.discovered) || realm.notice) && <div className="realm-access">
        {!realm.online && <button type="button" className="content-button" onClick={() => realmUi.setState({ panel: 'account' })}>Online Realm</button>}
        {realm.notice && <p role="status">{realm.notice}</p>}
      </div>}
      <section className="objective" aria-labelledby="objective-heading">
        <Crest />
        <div>
          <p className="eyebrow">Current Objective</p>
          <h1 ref={heading} id="objective-heading" tabIndex={-1}>{objective}</h1>
          <p role="status">{hint}</p>
          {checkpoint === 'chamber' && <p className="essence-count">Essences Awakened: {count}/{essences.length}</p>}
        </div>
      </section>
      {showTutorial && <aside className={`movement-tutorial${completed ? ' movement-tutorial--complete' : ''}`} aria-hidden={completed}>
        <p className="eyebrow">Movement</p>
        <p className="keyboard-help">WASD or arrows to move · Shift to run</p>
        <p className="keyboard-help">Drag or use Q / T to turn · R / F to tilt · E to interact</p>
        <p className="touch-help">Use the joystick to move · Drag to look</p>
      </aside>}
      {!sequence && interaction && <button type="button" className="touch-button world-interaction" onClick={interact} aria-keyshortcuts="E">
        {nearby && <span className="orb-prompt-name">{nearby.section} <span aria-hidden="true">·</span> {nearby.name}</span>}
        {nearby ? 'View Orb' : interaction === 'central-altar' ? 'Unlock Full Potential' :
          interaction === 'guardian' ? 'Speak' : interaction === 'open-door' ? 'Open Door' : 'Inspect Door'} <kbd>E</kbd>
      </button>}
      {!sequence && !interaction && (realm.keyNearby || realm.nearby) && <button type="button" className="touch-button world-interaction"
        onClick={interact} aria-keyshortcuts="E">{realm.keyNearby ? 'Inspect Rock' : 'Meet Seeker'} <kbd>E</kbd></button>}
      {sequence === 'chamber-reveal' && <button ref={skipReveal} type="button" className="touch-button chamber-skip"
        onClick={() => journey.getState().finishSequence(run, 'chamber-reveal')}>Skip reveal</button>}
      {sequence === 'door' && <button ref={skipReveal} type="button" className="touch-button chamber-skip"
        onClick={() => journey.getState().finishSequence(run, 'door')}>Skip door opening</button>}
      {sequence === 'essence-claim' && <button type="button" className="touch-button chamber-skip"
        onClick={() => journey.getState().finishSequence(run, 'essence-claim')}>Skip awakening</button>}
      {acquired && <div className="awakening-notice" role="status" style={{ '--archive-accent': acquired.color } as CSSProperties}>
        <p className="eyebrow">Essence Acquired</p>
        <p className="awakening-title">{acquired.name.toUpperCase()} AWAKENED</p>
        <p>{awakeningRegions[acquired.id].subtitle}</p>
        <p>{count}/{essences.length} Essences Awakened</p>
      </div>}
      <div className={`world-feedback${feedback ? ' world-feedback--shown' : ''}`} role="status">
        {feedback === 'sealed' ? 'The Ancient Guardian’s permission is required.' : feedback === 'granted' ? 'Access Granted' : ''}
      </div>
      {sequence === 'dialogue' && <GuardianDialogue reduced={reduced} mastered={ascended} onClose={closeDialogue} />}
      {archive && (sequence === 'orb-archive' || sequence === 'essence-claim') &&
        <SacredArchive essence={archive} reduced={reduced} dissolving={sequence === 'essence-claim'} claimed={claimed.includes(archive.id)}
          onClose={() => journey.getState().closeArchive(run)} onClaim={() => journey.getState().claimEssence(run)} />}
      <footer className="arrival-footer">
        {notice && <p>{notice}</p>}
        {ascended && !sequence && <button type="button" className="touch-button summary-button" onClick={() => journey.getState().openSummary(run)}>View Professional Summary</button>}
        <a className="text-link" href="#portfolio">View Portfolio</a>
      </footer>
    </div>
  )
}
