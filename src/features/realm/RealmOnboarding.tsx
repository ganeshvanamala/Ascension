import { useEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { Crest } from '../../ui/Ornaments'
import { completeOnboarding, hasCompletedOnboarding, realmUi } from './realmUi'

const steps = [
  { eyebrow: 'A shared sanctuary', title: 'Welcome to the Online Realm', body: 'Explore a living courtyard with other authenticated Seekers. Your Solo Journey remains the main experience, while the Realm adds a place to meet, create and share.' },
  { eyebrow: 'Your story, your way', title: 'Build a personalized portfolio', body: 'Open Seeker Studio whenever you are ready. Import a résumé, refine each archive, and customize the shadow avatar that represents you in the Realm.' },
  { eyebrow: 'A public threshold', title: 'Preview, publish and share', body: 'Your draft stays private until you choose to publish. Once ready, share your unique portfolio address with recruiters, collaborators or friends.' },
  { eyebrow: 'Return whenever you wish', title: 'Explore at your own pace', body: 'Walk near other Seekers to meet them, use the Realm navigation rail for quick actions, or switch back to the cinematic Solo Journey at any time.' },
] as const

export function RealmOnboarding() {
  const online = useStore(realmUi, state => state.online)
  const open = useStore(realmUi, state => state.onboarding)
  const identity = useStore(realmUi, state => state.identity)
  const [step, setStep] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!online || !open || !identity || hasCompletedOnboarding(identity.username)) {
      if (dialog.current?.open) dialog.current.close()
      return
    }
    setStep(0)
    dialog.current?.showModal()
  }, [identity, online, open])
  if (!online || !open || !identity || hasCompletedOnboarding(identity.username)) return null
  const current = steps[step]
  const finish = () => completeOnboarding(identity.username)
  return <dialog className="realm-onboarding" ref={dialog} aria-labelledby="realm-onboarding-title"
    onCancel={event => { event.preventDefault(); finish() }}>
    <div className="realm-onboarding-mark" aria-hidden="true"><Crest /></div>
    <p className="eyebrow">{current.eyebrow}</p>
    <h2 id="realm-onboarding-title">{current.title}</h2>
    <p className="realm-onboarding-body">{current.body}</p>
    <div className="realm-onboarding-progress" aria-label={`Tour step ${step + 1} of ${steps.length}`}>
      {steps.map((item, index) => <span key={item.title} className={index === step ? 'is-current' : ''} />)}
    </div>
    <div className="realm-actions realm-onboarding-actions">
      {step > 0 && <button type="button" className="content-button" onClick={() => setStep(value => value - 1)}>Back</button>}
      {step < steps.length - 1
        ? <button type="button" className="content-button content-button--primary" onClick={() => setStep(value => value + 1)}>Next</button>
        : <button type="button" className="content-button content-button--primary" onClick={finish}>Explore the Realm</button>}
      <button type="button" className="quiet-button" onClick={finish}>Skip tour</button>
    </div>
    <div className="realm-onboarding-shortcuts">
      <button type="button" className="content-button" onClick={() => { finish(); realmUi.setState({ panel: 'profile' }) }}>Build My Portfolio</button>
      <small>You can reopen this guide from Help &amp; Controls.</small>
    </div>
  </dialog>
}
