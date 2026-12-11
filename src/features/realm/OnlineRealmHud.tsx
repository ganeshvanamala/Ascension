import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { dataFrom, requireSupabase } from '../../lib/supabase'
import { realmEmotes, realmWorld } from '../multiplayer/realmWorld'
import { completeOnboarding, realmUi } from './realmUi'
import { useTask } from '../../ui/realmControls'
import { record } from '../../services/documents'

export function OnlineRealmHud() {
  const online = useStore(realmUi, state => state.online)
  const panel = useStore(realmUi, state => state.panel)
  const identity = useStore(realmUi, state => state.identity)
  const goal = useStore(realmUi, state => state.realmGoal)
  const pending = useStore(realmUi, state => state.friendsPending)
  const count = useStore(realmWorld, state => state.seekers.reduce((total, seeker) => total + Number(!seeker.offline), 1))
  const avatar = useStore(realmWorld, state => state.local)
  const [accountOpen, setAccountOpen] = useState(false)
  const [emotesOpen, setEmotesOpen] = useState(false)
  const task = useTask()
  useEffect(() => {
    if (!online) return
    let live = true
    void dataFrom(requireSupabase().rpc('my_friend_requests')).then(value => {
      if (!live) return
      const incoming = record(value).incoming
      realmUi.setState({ friendsPending: Array.isArray(incoming) ? incoming.length : 0 })
    }).catch(() => {})
    return () => { live = false }
  }, [online, identity?.username])
  if (!online || !identity || panel === 'profile') return null
  const path = `/${identity.username}`
  async function returnToSolo() { await (await import('../multiplayer/onlineRealm')).stopOnline() }
  function openPanel(panel: 'profile' | 'meet' | 'help' | 'friends') {
    setAccountOpen(false)
    realmUi.setState({ panel, target: panel === 'meet' ? realmUi.getState().nearby?.id ?? null : null })
  }
  return <aside className="realm-hud" aria-label="Online Realm navigation">
    <div className="realm-hud-status" role="status"><span className="realm-hud-live" aria-hidden="true" /><span>Online Realm</span><strong>{count} connected</strong></div>
    <nav className="realm-hud-navigation" aria-label="Realm destinations">
      <button type="button" className="realm-hud-link realm-hud-link--active" onClick={() => realmUi.setState({ panel: null, target: null })}><span aria-hidden="true">✦</span> Explore Realm</button>
      <button type="button" className="realm-hud-link" disabled={task.busy} onClick={() => void task.run(async () => {
        const allowed = await dataFrom(requireSupabase().rpc('seeker_studio_access'))
        if (!allowed || !realmUi.getState().online) throw new Error('Your Online Realm session is unavailable.')
        openPanel('profile')
      })}><span aria-hidden="true">◇</span> Build My Portfolio</button>
      <button type="button" className="realm-hud-link" onClick={() => openPanel('meet')}><span aria-hidden="true">◈</span> Meet Seekers</button>
      <button type="button" className="realm-hud-link" onClick={() => openPanel('friends')}><span aria-hidden="true">♢</span> Friends{pending > 0 && ` (${pending})`}</button>
      <a className="realm-hud-link" href={path} onClick={event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        void task.run(async () => { await returnToSolo(); location.assign(path) })
      }}><span aria-hidden="true">▣</span> My Portfolio</a>
      <button type="button" className="realm-hud-link" onClick={() => openPanel('help')}><span aria-hidden="true">?</span> Help &amp; Controls</button>
    </nav>
    <div className="realm-emote-dock">
      <button type="button" className="realm-hud-link realm-emote-toggle" aria-expanded={emotesOpen} aria-controls="realm-emote-palette"
        onClick={() => setEmotesOpen(open => !open)}><span aria-hidden="true">✦</span> Emotes <small>Share a little mischief</small></button>
      {emotesOpen && <div className="realm-emote-palette" id="realm-emote-palette" aria-label="Realm emotes">
        {realmEmotes.map(emote => <button type="button" className="realm-emote-option" key={emote.id} title={emote.label}
          onClick={() => void import('../multiplayer/onlineRealm').then(({ sendRealmEmote }) => {
            if (sendRealmEmote(emote.id)) setEmotesOpen(false)
            else realmUi.setState({ notice: 'Your emote could not reach the Realm. Try again in a moment.' })
          })}>
          <span aria-hidden="true">{emote.icon}</span><small>{emote.label}</small>
        </button>)}
      </div>}
    </div>
    <div className="realm-hud-goal"><span>Next step</span><p>{goal}</p></div>
    <details className="realm-hud-account" open={accountOpen} onToggle={event => setAccountOpen(event.currentTarget.open)}>
      <summary><span className="realm-hud-avatar" style={{ backgroundColor: avatar?.cloak }} aria-hidden="true">{identity.username[0]?.toUpperCase()}</span><span>@{identity.username}</span><span aria-hidden="true">⌄</span></summary>
      <div className="realm-hud-account-menu">
        {identity.admin && <button type="button" onClick={() => { setAccountOpen(false); realmUi.setState({ panel: 'creator' }) }}>Creator Dashboard</button>}
        <button type="button" onClick={() => { setAccountOpen(false); realmUi.setState({ onboarding: true }) }}>Replay Welcome Guide</button>
        <button type="button" onClick={() => void task.run(async () => {
          await navigator.clipboard.writeText(new URL(path, location.origin).href)
        }, 'Portfolio link copied.')}>Copy Portfolio Link</button>
        <button type="button" disabled={task.busy} onClick={() => void task.run(returnToSolo)}>Switch to Solo Mode</button>
        <button type="button" disabled={task.busy} onClick={() => void task.run(async () => {
          await returnToSolo()
          const { error } = await requireSupabase().auth.signOut({ scope: 'local' })
          if (error) throw error
          completeOnboarding(identity.username)
        })}>Log Out</button>
        {task.message && <p role="status">{task.message}</p>}
      </div>
    </details>
  </aside>
}
