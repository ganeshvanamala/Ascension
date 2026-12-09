import { useStore } from 'zustand'
import type { ReactNode } from 'react'
import { usePortfolio } from '../content/publishedPortfolio'
import { journey } from '../state/journey'
import type { MotionPreference } from '../state/persistence'
import { Crest } from './Ornaments'

export function MotionControl() {
  const preference = useStore(journey, (state) => state.motion)
  return (
    <label className="motion-control">
      <span>Motion</span>
      <select aria-label="Motion" value={preference} onChange={(event) => journey.getState().setMotion(event.currentTarget.value as MotionPreference)}>
        <option value="system">System</option>
        <option value="reduced">Reduced</option>
        <option value="full">Full</option>
      </select>
    </label>
  )
}

export function Landing({ audioControl, onBegin }: { audioControl: ReactNode; onBegin: () => void }) {
  const { profile } = usePortfolio()
  const phase = useStore(journey, (state) => state.phase)
  const checkpoint = useStore(journey, (state) => state.checkpoint)
  const notice = useStore(journey, (state) => state.notice)
  const crossing = phase === 'crossing'
  return (
    <div className="landing-ui" inert={crossing}>
      <header className="landing-header">
        <div className="identity"><Crest /><div><span>{profile.displayName}</span><small>Portfolio</small></div></div>
        <div className="world-preferences">{audioControl}<MotionControl /></div>
      </header>
      <div className="landing-copy">
        <div className="title-rule" aria-hidden="true"><span /></div>
        <h1><span>The</span>{' '}Ascension</h1>
        <p className="subtitle">From Learner to Master</p>
        <div className="landing-actions">
          <button className="entry-button" onClick={onBegin} disabled={phase !== 'landing'}>
            <span className="entry-diamond" aria-hidden="true" />
            {checkpoint !== 'new' ? 'Continue Journey' : 'Enter the Journey'}
            <span className="entry-arrow" aria-hidden="true" />
          </button>
          <a className="text-link" href="#portfolio">View Portfolio</a>
          {checkpoint !== 'new' && phase === 'landing' && (
            <button className="quiet-button" onClick={() => {
              if (window.confirm('Restart the journey and clear all acquired essences?')) journey.getState().restart()
            }}>Restart Journey</button>
          )}
        </div>
        <div className="landing-status" role="status">{phase === 'preparing' ? 'Preparing the palace…' : notice}</div>
      </div>
    </div>
  )
}
