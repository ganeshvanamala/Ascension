import { useState } from 'react'
import { useStore } from 'zustand'
import { dataFrom, requireSupabase } from '../../lib/supabase'
import { realmWorld } from '../multiplayer/realmWorld'
import { realmUi } from './realmUi'
import { useTask } from '../../ui/realmControls'

export function OnlineRealmHud() {
  const online = useStore(realmUi, state => state.online)
  const identity = useStore(realmUi, state => state.identity)
  const count = useStore(realmWorld, state => state.seekers.reduce((total, seeker) => total + Number(!seeker.offline), 1))
  const avatar = useStore(realmWorld, state => state.local)
  const [expanded, setExpanded] = useState(false)
  const task = useTask()
  if (!online || !identity) return null
  const path = `/${identity.username}`
  async function returnToSolo() {
    await (await import('../multiplayer/onlineRealm')).stopOnline()
  }
  return <aside className="realm-hud" aria-label="Online Realm">
    <button type="button" className="content-button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
      <span className="realm-hud-avatar" style={{ backgroundColor: avatar?.cloak }} aria-hidden="true">{identity.username[0]?.toUpperCase()}</span>
      Online Realm · {count} connected
    </button>
    {expanded && <div className="realm-hud-actions">
      {identity.admin && <button type="button" onClick={() => { setExpanded(false); realmUi.setState({ panel: 'creator' }) }}>Creator Dashboard</button>}
      <button type="button" disabled={task.busy} onClick={() => void task.run(async () => {
        const allowed = await dataFrom(requireSupabase().rpc('seeker_studio_access'))
        if (!allowed || !realmUi.getState().online) throw new Error('Your Online Realm session is unavailable.')
        setExpanded(false)
        realmUi.setState({ panel: 'profile' })
      })}>Seeker Studio</button>
      <a href={path} onClick={event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        void task.run(async () => { await returnToSolo(); location.assign(path) })
      }}>My Portfolio</a>
      <button type="button" onClick={() => void task.run(async () => {
        await navigator.clipboard.writeText(new URL(path, location.origin).href)
      }, 'Portfolio link copied.')}>Copy Portfolio Link</button>
      <button type="button" disabled={task.busy} onClick={() => void task.run(returnToSolo)}>Switch to Solo Mode</button>
      <button type="button" disabled={task.busy} onClick={() => void task.run(async () => {
        await returnToSolo()
        const { error } = await requireSupabase().auth.signOut({ scope: 'local' })
        if (error) throw error
      })}>Logout</button>
      {task.message && <p role="status">{task.message}</p>}
    </div>}
  </aside>
}
