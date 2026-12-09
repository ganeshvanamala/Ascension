import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'
import { supabaseConfig } from './supabaseConfig'

export const supabase = supabaseConfig ? createClient<Database>(supabaseConfig.url, supabaseConfig.key, {
  auth: {
    flowType: 'pkce', persistSession: true, autoRefreshToken: true,
    // Let the SDK detect PKCE codes separately from implicit token callbacks.
    // Owner invitations with fragment tokens are handled by acceptOwnerInvitation.
    detectSessionInUrl: (_url, params) => params.type !== 'invite' && !params.code &&
      Boolean(params.access_token || params.error || params.error_description || params.error_code),
  },
}) : null

let receivedRecovery = false
supabase?.auth.onAuthStateChange(event => {
  if (event === 'PASSWORD_RECOVERY') receivedRecovery = true
  if (event === 'SIGNED_OUT') receivedRecovery = false
})

export function passwordRecoveryReady() {
  return receivedRecovery
}

export function clearPasswordRecovery() {
  receivedRecovery = false
}

export function requireSupabase() {
  if (!supabase) throw new Error('The Online Realm is unavailable.')
  return supabase
}

export async function dataFrom<Result extends { data?: unknown; error: { message: string } | null }>(
  request: PromiseLike<Result>,
): Promise<Result['data']> {
  const result = await request
  if (result.error) throw new Error(result.error.message)
  return result.data
}

export async function acceptOwnerInvitation() {
  const url = new URL(window.location.href)
  const fragment = new URLSearchParams(url.hash.slice(1))
  if (fragment.get('type') !== 'invite') return false
  const access_token = fragment.get('access_token')
  const refresh_token = fragment.get('refresh_token')
  url.hash = ''
  url.searchParams.set('auth', 'invite')
  history.replaceState(null, '', url)
  if (!access_token || !refresh_token) throw new Error('The owner invitation was incomplete or expired.')
  await dataFrom(requireSupabase().auth.setSession({ access_token, refresh_token }))
  receivedRecovery = true
  return true
}
