import { spawnSync } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'

const [projectRef, email, redirectTo] = process.argv.slice(2)
if (!/^[a-z0-9]{20}$/.test(projectRef ?? '') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? '') || !redirectTo) {
  process.exitCode = 1
  console.error('Usage: node scripts/invite-owner.mjs <project-ref> <owner-email> <allowed-invite-redirect>')
} else {
  try {
    const redirect = new URL(redirectTo)
    if (redirect.protocol !== 'https:' && redirect.hostname !== 'localhost' && redirect.hostname !== '127.0.0.1') {
      throw new Error('Use an HTTPS redirect, or a local development address.')
    }
    const configured = process.env.SUPABASE_SERVICE_ROLE_KEY
    const cli = configured ? null : spawnSync('supabase', ['projects', 'api-keys', '--project-ref', projectRef, '-o', 'json'],
      { encoding: 'utf8', windowsHide: true })
    if (cli && cli.status !== 0) throw new Error('The authenticated CLI could not access project keys.')
    let keys = []
    if (cli) {
      try { keys = JSON.parse(cli.stdout) }
      catch { throw new Error('The CLI did not return a recognized key list.') }
    }
    const serviceKey = configured || keys.find(key => ['service_role','secret'].includes(key.name ?? key.type))?.api_key
    if (!serviceKey) throw new Error('The project does not have an accessible server key.')
    const client = createClient(`https://${projectRef}.supabase.co`, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    const { data, error } = await client.auth.admin.inviteUserByEmail(email, { redirectTo: redirect.href })
    if (error || !data.user) throw new Error('Auth could not send the owner invitation. Check the Auth redirect, email settings, and any existing account.')
    const staged = await client.rpc('stage_owner_invite', { p_user: data.user.id, p_email: email })
    if (staged.error) throw new Error('The invitation was sent, but the project could not stage the owner role. Check the applied schema before retrying.')
    console.log(staged.data === 'provisioned' ? 'The verified owner role was provisioned.' : 'Owner invitation sent. The role is staged for email verification.')
  } catch (error) {
    process.exitCode = 1
    console.error(error instanceof Error ? error.message : 'Owner invitation failed.')
  }
}
