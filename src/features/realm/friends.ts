import { dataFrom, requireSupabase } from '../../lib/supabase'
import { record, text } from '../../services/documents'

export type FriendPerson = { id: string; username: string; displayName: string; online: boolean; visibility?: string; relationship?: string }
export type FriendRequest = { id: string; userId: string; username: string; displayName: string; createdAt?: string }

function person(value: unknown): FriendPerson {
  const item = record(value)
  return { id: text(item.id), username: text(item.username), displayName: text(item.display_name) || text(item.username), online: item.online === true,
    visibility: text(item.visibility), relationship: text(item.relationship) }
}
function request(value: unknown): FriendRequest {
  const item = record(value)
  return { id: text(item.id), userId: text(item.user_id), username: text(item.username), displayName: text(item.display_name) || text(item.username), createdAt: text(item.created_at) }
}

export async function searchSeekers(query: string) {
  const value = await dataFrom(requireSupabase().rpc('search_seekers', { p_query: query }))
  return Array.isArray(value) ? value.map(person).filter(item => item.id && item.username) : []
}
export async function loadFriendRequests() {
  const value = record(await dataFrom(requireSupabase().rpc('my_friend_requests')))
  return {
    incoming: Array.isArray(value.incoming) ? value.incoming.map(request).filter(item => item.id) : [],
    outgoing: Array.isArray(value.outgoing) ? value.outgoing.map(request).filter(item => item.id) : [],
  }
}
export async function loadFriends() {
  const value = await dataFrom(requireSupabase().rpc('my_friends'))
  return Array.isArray(value) ? value.map(person).filter(item => item.id && item.username) : []
}
export async function friendStatus(id: string) {
  return record(await dataFrom(requireSupabase().rpc('seeker_identity', { p_subject: id })))
}
