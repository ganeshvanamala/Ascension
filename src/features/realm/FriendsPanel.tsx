import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { dataFrom, requireSupabase } from '../../lib/supabase'
import { realmUi } from './realmUi'
import { useTask } from '../../ui/realmControls'
import { loadFriendRequests, loadFriends, searchSeekers } from './friends'
import type { FriendPerson, FriendRequest } from './friends'

type Tab = 'search' | 'requests' | 'friends'

export function FriendsPanel({ close }: { close: () => void }) {
  const [tab, setTab] = useState<Tab>('search')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<FriendPerson[]>([])
  const [incoming, setIncoming] = useState<FriendRequest[]>([])
  const [outgoing, setOutgoing] = useState<FriendRequest[]>([])
  const [friends, setFriends] = useState<FriendPerson[]>([])
  const [loading, setLoading] = useState(true)
  const task = useTask()
  const online = useStore(realmUi, state => state.online)

  async function refresh() {
    setLoading(true)
    try {
      const [requests, people] = await Promise.all([loadFriendRequests(), loadFriends()])
      setIncoming(requests.incoming); setOutgoing(requests.outgoing); setFriends(people)
      realmUi.setState({ friendsPending: requests.incoming.length })
      if (query.trim()) setResults(await searchSeekers(query.trim()))
    } finally { setLoading(false) }
  }
  useEffect(() => { void refresh().catch(error => task.setMessage(error instanceof Error ? error.message : 'Friends could not be loaded.')) }, [])
  useEffect(() => {
    if (!query.trim()) { setResults([]); return }
    const timer = window.setTimeout(() => void searchSeekers(query.trim()).then(setResults).catch(() => setResults([])), 250)
    return () => window.clearTimeout(timer)
  }, [query])
  async function action(action: () => Promise<unknown>, message: string) {
    await task.run(async () => { await action(); await refresh() }, message)
  }
  return <div className="friends-panel">
    <div className="friends-intro"><p className="realm-lead">Find trusted Seekers for Friends Only portfolio access.</p><p>Search exposes only usernames, display names and online status. Private résumé and contact data stay protected.</p></div>
    <nav className="realm-tabs" aria-label="Friends sections">
      {([['search', 'Find Seekers'], ['requests', `Requests${incoming.length ? ` (${incoming.length})` : ''}`], ['friends', `Friends${friends.length ? ` (${friends.length})` : ''}`]] as const).map(([key, label]) =>
        <button type="button" key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>)}
    </nav>
    {loading && <p role="status">Loading your circle…</p>}
    {!loading && tab === 'search' && <section className="friends-section">
      <label className="realm-field">Search by username<input value={query} autoCapitalize="none" spellCheck={false} placeholder="e.g. ganesh_123" onChange={event => setQuery(event.target.value)} /></label>
      <ul className="friends-list">{results.map(person => <li key={person.id} className="friends-row"><span className={`friends-presence${person.online ? ' is-online' : ''}`} aria-label={person.online ? 'Online' : 'Offline'} />
        <span><strong>@{person.username}</strong><small>{person.displayName}</small></span><span className="friends-row-actions">
          {person.relationship === 'friends' && <em>Friends</em>}
          {person.relationship === 'outgoing' && <button type="button" className="quiet-button" disabled>Request Sent</button>}
          {person.relationship === 'incoming' && <button type="button" className="content-button" disabled={task.busy} onClick={() => setTab('requests')}>Respond</button>}
          {(!person.relationship || person.relationship === 'none') && <button type="button" className="content-button content-button--primary" disabled={task.busy} onClick={() => void action(() => dataFrom(requireSupabase().rpc('send_friend_request', { p_subject: person.id })), 'Friend request sent.')}>Add Friend</button>}
          {person.relationship === 'blocked' && <button type="button" className="quiet-button" disabled={task.busy} onClick={() => void action(() => dataFrom(requireSupabase().rpc('block_seeker', { p_subject: person.id, p_block: false })), 'Seeker unblocked.')}>Unblock</button>}
        </span></li>)}</ul>
      {query.trim() && !results.length && <p role="status">No matching Seekers found.</p>}
      {!query.trim() && <p className="friends-empty">Search for a username to begin.</p>}
    </section>}
    {!loading && tab === 'requests' && <section className="friends-section"><h3>Incoming Requests</h3>
      {!incoming.length && <p className="friends-empty">No pending incoming requests.</p>}
      <ul className="friends-list">{incoming.map(request => <li key={request.id} className="friends-row"><span><strong>@{request.username}</strong><small>{request.displayName}</small></span><span className="friends-row-actions"><button type="button" className="content-button content-button--primary" disabled={task.busy} onClick={() => void action(() => dataFrom(requireSupabase().rpc('respond_friend_request', { p_request: request.id, p_accept: true })), 'Friend request accepted.')}>Accept</button><button type="button" className="quiet-button" disabled={task.busy} onClick={() => void action(() => dataFrom(requireSupabase().rpc('respond_friend_request', { p_request: request.id, p_accept: false })), 'Request declined.')}>Decline</button></span></li>)}</ul>
      <h3>Outgoing Requests</h3><ul className="friends-list">{outgoing.map(request => <li key={request.id} className="friends-row"><span><strong>@{request.username}</strong><small>{request.displayName}</small></span><button type="button" className="quiet-button" disabled={task.busy} onClick={() => void action(() => dataFrom(requireSupabase().rpc('cancel_friend_request', { p_request: request.id })), 'Request cancelled.')}>Cancel</button></li>)}</ul>
    </section>}
    {!loading && tab === 'friends' && <section className="friends-section"><h3>Your Friends</h3>{!friends.length && <p className="friends-empty">Accept a request to build your circle.</p>}<ul className="friends-list">{friends.map(person => <li key={person.id} className="friends-row"><span className={`friends-presence${person.online ? ' is-online' : ''}`} aria-label={person.online ? 'Online' : 'Offline'} /><span><strong>@{person.username}</strong><small>{person.displayName}</small></span><span className="friends-row-actions"><a className="quiet-button" href={`/${person.username}`}>View Portfolio</a><button type="button" className="quiet-button" disabled={task.busy} onClick={() => void action(() => dataFrom(requireSupabase().rpc('remove_friend', { p_subject: person.id })), 'Friend removed and access revoked.')}>Remove</button><button type="button" className="quiet-button" disabled={task.busy} onClick={() => void action(() => dataFrom(requireSupabase().rpc('block_seeker', { p_subject: person.id, p_block: true })), 'Seeker blocked and access revoked.')}>Block</button></span></li>)}</ul></section>}
    {task.message && <p role="status">{task.message}</p>}
    <div className="realm-actions"><button type="button" className="content-button" onClick={close}>{online ? 'Return to Realm' : 'Close'}</button></div>
  </div>
}
