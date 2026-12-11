import type { RealtimeChannel } from '@supabase/supabase-js'
import { journey } from '../../state/journey'
import { dataFrom, requireSupabase } from '../../lib/supabase'
import { record, text, uuidPattern } from '../../services/documents'
import { getAccount, parseAvatar, parseSettings } from '../realm/accountData'
import { realmUi } from '../realm/realmUi'
import { isCourtyard, localPose, placeOffline, readEmote, readPose, realmWorld, remotePoses, showRealmEmote } from './realmWorld'
import type { PosePacket, RealmEmoteId, RealmSeeker } from './realmWorld'

type Connection = {
  user: string; session: string; presence: RealtimeChannel; sender: RealtimeChannel;
  receivers: Map<string, { channel: RealtimeChannel; session: string }>;
  refreshTimer: number; motionTimer: number; leaseTimer: number; refreshPending: boolean;
  subscribed: boolean; sequence: number; rosterTime: number; failures: number;
  unsubscribe: () => void;
}

let active: Connection | null = null
let joining = false
const topicFor = (id: string) => `ascension:move:${id}`

function tabSession(user: string) {
  const key = `ascension.realm-seat.${user}`
  const created = crypto.randomUUID()
  try {
    const previous = sessionStorage.getItem(key)
    if (previous && uuidPattern.test(previous)) return previous
    sessionStorage.setItem(key, created)
  } catch { /* An ephemeral tab still has an isolated seat. */ }
  return created
}

function subscribe(channel: RealtimeChannel, connectionChanged: (connected: boolean) => void) {
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('The private Realm channel did not open.')), 10_000)
    channel.subscribe(status => {
      const connected = status === 'SUBSCRIBED'
      connectionChanged(connected)
      if (connected) {
        window.clearTimeout(timeout)
        resolve()
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        window.clearTimeout(timeout)
        reject(new Error('The private Realm channel is unavailable.'))
      }
    })
  })
}

function decodeRoster(value: unknown, offline: boolean): RealmSeeker[] {
  if (!Array.isArray(value)) return []
  return value.slice(0, offline ? 8 : 16).flatMap(row => {
    const item = record(row)
    const id = text(item.id), session = text(item.session_id)
    if (!uuidPattern.test(id) || (!offline && !uuidPattern.test(session))) return []
    const username = text(item.username, 30)
    return [{ id, session: offline ? undefined : session, username: username || text(item.name, 30) || 'seeker', name: text(item.name, 160) || username || 'Seeker',
      avatar: parseAvatar(item.avatar), published: item.published === true, offline }]
  })
}

async function refreshRoster(connection: Connection) {
  if (connection !== active || connection.refreshPending || Date.now() - connection.rosterTime < 1200) return
  connection.refreshPending = true
  connection.rosterTime = Date.now()
  const client = requireSupabase()
  try {
    const result = record(await dataFrom(client.rpc('realm_roster', { p_client: connection.session })))
    if (connection !== active) return
    const online = [...new Map(decodeRoster(result.online, false).map(person => [person.id, person])).values()]
    const ids = new Set(online.map(person => person.id))
    const offline = decodeRoster(result.offline, true).filter(person => !ids.has(person.id))
    for (const [id, receiver] of connection.receivers) {
      if (online.some(person => person.id === id && person.session === receiver.session)) continue
      connection.receivers.delete(id); remotePoses.delete(id)
      void client.removeChannel(receiver.channel)
    }
    for (const person of online) {
      const session = person.session
      if (!session || person.id === connection.user || connection.receivers.has(person.id)) continue
      const channel = client.channel(topicFor(person.id), { config: { private: true } })
      channel.on('broadcast', { event: 'pose' }, ({ payload }) => {
        if (active !== connection) return
        const now = performance.now()
        const latest = remotePoses.get(person.id)
        if (latest && now - latest.at < 64) return
        const packet = readPose(payload, session)
        if (!packet || (latest && packet.seq <= latest.packet.seq)) return
        remotePoses.set(person.id, { packet, at: now })
      }).on('broadcast', { event: 'emote' }, ({ payload }) => {
        if (active !== connection) return
        const id = readEmote(payload, session)
        if (id) showRealmEmote(person.id, id)
      }).subscribe()
      connection.receivers.set(person.id, { channel, session })
    }
    realmWorld.setState({ seekers: [...online, ...placeOffline(offline, connection.session)] })
    connection.failures = 0
    realmUi.setState({ notice: '' })
  } catch (error) {
    if (active !== connection) return
    if (error instanceof Error && /session is required|account is required/i.test(error.message)) {
      // A lost lease is rechecked by the renewal path. Moderation and maintenance end it there.
      void renew(connection)
    } else {
      realmUi.setState({ notice: 'Reconnecting to the Online Realm…' })
    }
  } finally {
    connection.refreshPending = false
  }
}

async function renew(connection: Connection) {
  if (active !== connection) return
  const client = requireSupabase()
  try {
    const renewal = await client.rpc('join_realm', { p_client: connection.session })
    if (active !== connection) return
    if (renewal.error) {
      if (renewal.error.code === '42501' || /already has|courtyard is full/i.test(renewal.error.message)) {
        await stopOnline('Online access ended. Solo mode resumed.')
        return
      }
      throw new Error(renewal.error.message)
    }
    connection.failures = 0
    void refreshRoster(connection)
  } catch {
    if (active !== connection) return
    connection.failures++
    if (connection.failures >= 3) await stopOnline('Connection lost. Solo mode resumed.')
    else realmUi.setState({ notice: 'Reconnecting to the Online Realm…' })
  }
}

export async function startOnline(user: string) {
  if (active || joining) return
  const client = requireSupabase()
  joining = true
  const session = tabSession(user)
  try {
    const account = await getAccount()
    if (!account || account.id !== user || !account.verified || account.suspended) throw new Error('An active, verified account is required.')
    const settings = parseSettings(await dataFrom(client.rpc('join_realm', { p_client: session })))
    await client.realtime.setAuth()
    const presence = client.channel('ascension:presence', { config: { private: true, presence: { key: session } } })
    const sender = client.channel(topicFor(user), { config: { private: true } })
    const connection: Connection = { user, session, presence, sender, receivers: new Map(), subscribed: false,
      refreshTimer: 0, motionTimer: 0, leaseTimer: 0, refreshPending: false, sequence: Date.now() * 1000, rosterTime: 0, failures: 0,
      unsubscribe: () => {},
    }
    active = connection
    localPose.visible = false
    realmWorld.setState({ local: account.avatar, localId: user, emotes: {} })
    connection.unsubscribe = client.auth.onAuthStateChange((event, next) => {
      if ((event === 'SIGNED_OUT' || next?.user.id !== user) && active === connection) {
        window.setTimeout(() => { if (active === connection) void stopOnline('Your session ended. Solo mode resumed.') }, 0)
      }
    }).data.subscription.unsubscribe
    presence.on('presence', { event: 'sync' }, () => void refreshRoster(connection))
    await Promise.all([subscribe(presence, connected => {
      if (connected && active === connection) {
        void presence.track({ session })
        void refreshRoster(connection)
      }
    }), subscribe(sender, connected => {
      if (active !== connection) return
      connection.subscribed = connected
      if (connection.subscribed) void refreshRoster(connection)
      else realmUi.setState({ notice: 'Reconnecting to the Online Realm…' })
    })])
    if (active !== connection) return
    connection.motionTimer = window.setInterval(() => {
      if (!connection.subscribed || document.hidden || !isCourtyard(localPose.position)) return
      const yaw = Math.atan2(Math.sin(localPose.yaw), Math.cos(localPose.yaw))
      const packet: PosePacket = { v: 1, session, seq: ++connection.sequence, ...localPose.position, yaw,
        gait: localPose.gait, visible: localPose.visible }
      void sender.send({ type: 'broadcast', event: 'pose', payload: packet }).catch(() => {})
    }, 100)
    connection.refreshTimer = window.setInterval(() => void refreshRoster(connection), 5000)
    connection.leaseTimer = window.setInterval(() => void renew(connection), Math.min(settings.lease_seconds * 300, 14_000))
    realmUi.setState({ online: true, notice: '' })
    if (journey.getState().phase === 'landing') journey.getState().begin()
    void refreshRoster(connection)
  } catch (error) {
    if (active?.session === session) await stopOnline()
    else void client.rpc('leave_realm', { p_client: session })
    throw error
  } finally { joining = false }
}

export async function stopOnline(notice = '') {
  const connection = active
  active = null
  realmUi.setState({ online: false, nearby: null, notice })
  realmWorld.setState({ seekers: [], local: null, localId: null, emotes: {} })
  localPose.visible = false
  remotePoses.clear()
  if (!connection) return
  const client = requireSupabase()
  window.clearInterval(connection.refreshTimer)
  window.clearInterval(connection.motionTimer)
  window.clearInterval(connection.leaseTimer)
  connection.unsubscribe()
  await Promise.allSettled([
    client.rpc('leave_realm', { p_client: connection.session }),
    ...[connection.presence, connection.sender, ...[...connection.receivers.values()].map(item => item.channel)]
      .map(channel => client.removeChannel(channel)),
  ])
}

export function sendRealmEmote(id: RealmEmoteId) {
  const connection = active
  if (!connection || !connection.subscribed) return false
  showRealmEmote(connection.user, id)
  void connection.sender.send({ type: 'broadcast', event: 'emote', payload: { v: 1, session: connection.session, id } }).catch(() => {})
  return true
}
