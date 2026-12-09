import { createStore } from 'zustand/vanilla'
import { journeyKey, loadJourney, loadMotion, settingsKey, storage, writeSave } from './persistence.ts'
import type { Checkpoint, MotionPreference } from './persistence.ts'
import { essences, findEssence } from '../content/essences.ts'
import type { EssenceId } from '../content/essences.ts'

export type ScenePhase = 'landing' | 'preparing' | 'crossing' | 'arrival'
export type GuideStatus = 'en-route' | 'hint' | 'reached'
export type Interaction = 'guardian' | 'sealed-door' | 'open-door' | 'central-altar' | EssenceId
export type Sequence = 'dialogue' | 'blessing' | 'door' | 'chamber-reveal' | 'orb-archive' | 'essence-claim' | 'ascension'
export type TimedSequence = Exclude<Sequence, 'dialogue' | 'orb-archive'>

const sessionOnly = 'Progress can be kept for this visit only.'

export function createJourneyStore(port = storage) {
  const saved = loadJourney(port)
  const motion = loadMotion(port)
  return createStore<{
    phase: ScenePhase
    checkpoint: Checkpoint
    motion: MotionPreference
    worldReady: boolean
    sceneRun: number
    notice: string
    guide: GuideStatus
    tutorialCompleted: boolean
    chamberRevealed: boolean
    activeEssence: EssenceId | null
    claimedOrbIds: readonly EssenceId[]
    awakening: EssenceId | null
    ascended: boolean
    summaryOpen: boolean
    masterTurn: number
    interaction: Interaction | null
    sequence: Sequence | null
    feedback: 'sealed' | 'granted' | null
    begin: () => void
    ready: (run: number) => void
    arrive: (run: number) => void
    leave: () => void
    restart: () => void
    demonstrateMovement: (run: number) => void
    updateGuide: (run: number, guide: GuideStatus) => void
    updateInteraction: (run: number, interaction: Interaction | null) => void
    interact: (run: number) => void
    closeDialogue: (run: number, completed: boolean) => void
    finishSequence: (run: number, sequence: TimedSequence) => void
    enterPalace: (run: number) => void
    enterChamber: (run: number) => void
    closeArchive: (run: number) => void
    claimEssence: (run: number) => void
    showAwakening: (run: number) => void
    clearAwakening: (run: number, essence: EssenceId) => void
    clearFeedback: (run: number) => void
    openSummary: (run: number) => void
    replayAscension: (run: number) => void
    continueExploring: (run: number) => void
    rotateMaster: (run: number, radians: number) => void
    resetMasterView: (run: number) => void
    setMotion: (preference: MotionPreference) => void
  }>((set, get) => ({
    phase: 'landing',
    checkpoint: saved.value.checkpoint,
    motion: motion.value,
    worldReady: false,
    sceneRun: 0,
    guide: 'en-route',
    tutorialCompleted: saved.value.tutorialCompleted === true,
    chamberRevealed: saved.value.chamberRevealed === true,
    activeEssence: null,
    claimedOrbIds: saved.value.claimedOrbIds ?? [],
    awakening: null,
    ascended: saved.value.ascensionCompleted === true,
    summaryOpen: false,
    masterTurn: 0,
    interaction: null,
    sequence: null,
    feedback: null,
    notice: saved.issue === 'newer' ? 'A save from a newer version was preserved. Progress is available for this visit.'
      : saved.issue === 'corrupt' ? 'The previous save could not be read.' : saved.issue === 'unavailable' ? sessionOnly : '',
    begin: () => {
      if (get().phase === 'landing') set({ phase: get().worldReady ? 'crossing' : 'preparing' })
    },
    ready: (run) => {
      const { phase, sceneRun } = get()
      if (sceneRun !== run) return
      set({ worldReady: true, phase: phase === 'preparing' ? 'crossing' : phase })
    },
    arrive: (run) => {
      if (get().phase !== 'crossing' || get().sceneRun !== run) return
      const { checkpoint: existing, chamberRevealed, tutorialCompleted, ascended } = get()
      const checkpoint = existing === 'new' ? 'courtyard' : existing
      const sequence = checkpoint === 'chamber' && !chamberRevealed ? 'chamber-reveal' : null
      const savedArrival = existing !== 'new' || writeSave(port, journeyKey, { checkpoint, tutorialCompleted: tutorialCompleted || undefined })
      set({ phase: 'arrival', checkpoint, sequence, summaryOpen: ascended, ...(savedArrival ? {} : { notice: sessionOnly }) })
    },
    leave: () => set(({ sceneRun }) => ({ phase: 'landing', worldReady: false, sceneRun: sceneRun + 1, guide: 'en-route',
      sequence: null, interaction: null, feedback: null, activeEssence: null, awakening: null, summaryOpen: false, masterTurn: 0 })),
    restart: () => {
      const reset = writeSave(port, journeyKey, { checkpoint: 'new' })
      set(({ sceneRun }) => ({ checkpoint: 'new', phase: 'landing', worldReady: false, sceneRun: sceneRun + 1, notice: reset ? '' : sessionOnly,
        guide: 'en-route', tutorialCompleted: false, sequence: null, interaction: null, feedback: null, chamberRevealed: false,
        activeEssence: null, awakening: null, claimedOrbIds: [], ascended: false, summaryOpen: false, masterTurn: 0 }))
    },
    demonstrateMovement: (run) => {
      const { phase, sceneRun, tutorialCompleted, checkpoint, chamberRevealed, claimedOrbIds, ascended } = get()
      if (phase !== 'arrival' || sceneRun !== run || tutorialCompleted) return
      const savedTutorial = writeSave(port, journeyKey, { checkpoint, tutorialCompleted: true, chamberRevealed: chamberRevealed || undefined,
        claimedOrbIds: claimedOrbIds.length ? claimedOrbIds : undefined, ascensionCompleted: ascended || undefined })
      set({ tutorialCompleted: true, ...(savedTutorial ? {} : { notice: sessionOnly }) })
    },
    updateGuide: (run, guide) => {
      const current = get()
      if (current.phase === 'arrival' && current.sceneRun === run && current.guide !== guide && current.guide !== 'reached') set({ guide })
    },
    updateInteraction: (run, interaction) => {
      const current = get()
      if (current.phase === 'arrival' && current.sceneRun === run && current.sequence === null && !current.summaryOpen && current.interaction !== interaction) set({ interaction })
    },
    interact: (run) => {
      const { phase, sceneRun, sequence, interaction, checkpoint, chamberRevealed, claimedOrbIds, ascended, summaryOpen, tutorialCompleted } = get()
      if (phase !== 'arrival' || sceneRun !== run || sequence || summaryOpen) return
      if (interaction === 'guardian') set({ sequence: 'dialogue', interaction: null, feedback: null })
      else if (interaction === 'sealed-door' && checkpoint === 'courtyard') set({ feedback: 'sealed' })
      else if (interaction === 'open-door' && checkpoint === 'guardian-briefed') set({ sequence: 'door', interaction: null, feedback: null })
      else if (interaction === 'central-altar') {
        if (checkpoint !== 'chamber' || !chamberRevealed || ascended || claimedOrbIds.length !== essences.length) return
        const committed = writeSave(port, journeyKey, { checkpoint, chamberRevealed: true, claimedOrbIds,
          tutorialCompleted: tutorialCompleted || undefined, ascensionCompleted: true })
        set({ ascended: true, sequence: 'ascension', interaction: null, awakening: null, ...(committed ? {} : { notice: sessionOnly }) })
      }
      else if (checkpoint === 'chamber' && chamberRevealed) {
        const essence = findEssence(interaction)
        if (essence) set({ sequence: 'orb-archive', activeEssence: essence.id, interaction: null })
      }
    },
    closeDialogue: (run, completed) => {
      const { phase, sceneRun, sequence, checkpoint, tutorialCompleted } = get()
      if (phase !== 'arrival' || sceneRun !== run || sequence !== 'dialogue') return
      if (!completed || checkpoint !== 'courtyard') {
        set({ sequence: null })
        return
      }
      const savedAccess = writeSave(port, journeyKey, { checkpoint: 'guardian-briefed', tutorialCompleted: tutorialCompleted || undefined })
      set({ sequence: 'blessing', checkpoint: 'guardian-briefed', ...(savedAccess ? {} : { notice: sessionOnly }) })
    },
    finishSequence: (run, kind) => {
      const { phase, sceneRun, sequence, checkpoint, tutorialCompleted, activeEssence } = get()
      if (phase !== 'arrival' || sceneRun !== run || sequence !== kind) return
      if (kind === 'ascension') {
        set({ sequence: null, summaryOpen: true, masterTurn: 0 })
        return
      }
      if (kind === 'essence-claim') {
        set({ sequence: null, awakening: activeEssence, activeEssence: null })
        return
      }
      if (kind === 'chamber-reveal') {
        if (checkpoint !== 'chamber') return
        const savedReveal = writeSave(port, journeyKey, { checkpoint, tutorialCompleted: tutorialCompleted || undefined, chamberRevealed: true })
        set({ sequence: null, chamberRevealed: true, ...(savedReveal ? {} : { notice: sessionOnly }) })
        return
      }
      if (checkpoint !== 'guardian-briefed') return
      if (kind === 'blessing') set({ sequence: null, guide: 'en-route', feedback: 'granted' })
      else {
        const savedDoor = writeSave(port, journeyKey, { checkpoint: 'doors-open', tutorialCompleted: tutorialCompleted || undefined })
        set({ checkpoint: 'doors-open', sequence: null, ...(savedDoor ? {} : { notice: sessionOnly }) })
      }
    },
    enterPalace: (run) => {
      const { phase, sceneRun, sequence, checkpoint, tutorialCompleted } = get()
      if (phase !== 'arrival' || sceneRun !== run || sequence || checkpoint !== 'doors-open') return
      const savedEntry = writeSave(port, journeyKey, { checkpoint: 'palace-entered', tutorialCompleted: tutorialCompleted || undefined })
      set({ checkpoint: 'palace-entered', ...(savedEntry ? {} : { notice: sessionOnly }) })
    },
    enterChamber: (run) => {
      const { phase, sceneRun, sequence, checkpoint, tutorialCompleted } = get()
      if (phase !== 'arrival' || sceneRun !== run || sequence || checkpoint !== 'palace-entered') return
      const savedDiscovery = writeSave(port, journeyKey, { checkpoint: 'chamber', tutorialCompleted: tutorialCompleted || undefined })
      set({ checkpoint: 'chamber', sequence: 'chamber-reveal', interaction: null, ...(savedDiscovery ? {} : { notice: sessionOnly }) })
    },
    closeArchive: (run) => {
      const { phase, sceneRun, sequence } = get()
      if (phase === 'arrival' && sceneRun === run && sequence === 'orb-archive') set({ sequence: null, activeEssence: null })
    },
    claimEssence: (run) => {
      const { phase, sceneRun, sequence, checkpoint, chamberRevealed, activeEssence, claimedOrbIds, tutorialCompleted } = get()
      if (phase !== 'arrival' || sceneRun !== run || sequence !== 'orb-archive' || checkpoint !== 'chamber' ||
          !chamberRevealed || !activeEssence || claimedOrbIds.includes(activeEssence)) return
      const nextClaims = [...claimedOrbIds, activeEssence]
      const savedClaim = writeSave(port, journeyKey, { checkpoint, chamberRevealed: true,
        tutorialCompleted: tutorialCompleted || undefined, claimedOrbIds: nextClaims })
      set({ claimedOrbIds: nextClaims, sequence: 'essence-claim', awakening: null, ...(savedClaim ? {} : { notice: sessionOnly }) })
    },
    showAwakening: (run) => {
      const { phase, sceneRun, sequence, activeEssence, awakening } = get()
      if (phase === 'arrival' && sceneRun === run && sequence === 'essence-claim' && awakening !== activeEssence) set({ awakening: activeEssence })
    },
    clearAwakening: (run, essence) => {
      const { sceneRun, sequence, awakening } = get()
      if (sceneRun === run && awakening === essence && sequence !== 'essence-claim') set({ awakening: null })
    },
    clearFeedback: (run) => {
      if (get().sceneRun === run && get().feedback) set({ feedback: null })
    },
    openSummary: (run) => {
      const { phase, sceneRun, sequence, ascended, summaryOpen } = get()
      if (phase === 'arrival' && sceneRun === run && ascended && !sequence && !summaryOpen) {
        set({ summaryOpen: true, interaction: null, awakening: null, masterTurn: 0 })
      }
    },
    replayAscension: (run) => {
      const { phase, sceneRun, sequence, ascended, summaryOpen } = get()
      if (phase !== 'arrival' || sceneRun !== run || sequence || !ascended || !summaryOpen) return
      set({ sequence: 'ascension', summaryOpen: false, interaction: null, awakening: null, masterTurn: 0 })
    },
    continueExploring: (run) => {
      const { phase, sceneRun, summaryOpen } = get()
      if (phase === 'arrival' && sceneRun === run && summaryOpen) set({ summaryOpen: false, masterTurn: 0 })
    },
    rotateMaster: (run, radians) => {
      const { sceneRun, summaryOpen, ascended, masterTurn } = get()
      if (sceneRun === run && summaryOpen && ascended && Number.isFinite(radians)) {
        set({ masterTurn: (masterTurn + radians) % (Math.PI * 2) })
      }
    },
    resetMasterView: (run) => {
      const { sceneRun, summaryOpen } = get()
      if (sceneRun === run && summaryOpen) set({ masterTurn: 0 })
    },
    setMotion: (preference) => {
      const savedPreference = writeSave(port, settingsKey, preference)
      set({ motion: preference, ...(savedPreference ? {} : { notice: 'The motion preference applies for this visit.' }) })
    },
  }))
}

export let journey = createJourneyStore()

export function initializePersonalJourney(ownerId: string) {
  const keyFor = (key: string) => key === journeyKey ? `${journeyKey}.${ownerId}` : key
  journey = createJourneyStore({
    getItem: key => storage.getItem(keyFor(key)),
    setItem: (key, value) => storage.setItem(keyFor(key), value),
  })
}
