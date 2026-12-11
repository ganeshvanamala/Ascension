import { lazy, Suspense, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { acceptOwnerInvitation, clearPasswordRecovery, dataFrom, passwordRecoveryReady, requireSupabase, supabase } from '../../lib/supabase'
import { Crest, EntranceEffects } from '../../ui/Ornaments'
import { journey } from '../../state/journey'
import { useTask } from '../../ui/realmControls'
import { defaultSettings, getAccount, getSettings, parseAccount } from './accountData'
import type { Account } from './accountData'
import { hasCompletedOnboarding, realmAvailableHere, realmUi } from './realmUi'
import { MeetSeeker, SeekerProfile } from './SeekerProfile'
import { FriendsPanel } from './FriendsPanel'
import './realm.css'
import './studio.css'

const CreatorSanctum = lazy(async () => ({ default: (await import('../admin/CreatorSanctum')).CreatorSanctum }))
type AuthMode = 'signin' | 'signup' | 'forgot' | 'recovery'

function entryIntent(next?: boolean) {
  try {
    const key = 'ascension.enter-realm'
    if (next === true) sessionStorage.setItem(key, 'yes')
    if (next === false) sessionStorage.removeItem(key)
    return sessionStorage.getItem(key) === 'yes'
  } catch { return false }
}
function callback(kind: 'verify' | 'recovery' | 'oauth') {
  const url = new URL('/', window.location.origin)
  url.searchParams.set('auth', kind)
  return url.href
}

function closePanel() {
  entryIntent(false)
  realmUi.setState({ panel: null, target: null })
}

function nextRealmGoal(account: Account | null) {
  if (!account?.username) return 'Choose your Seeker username to reserve your portfolio address.'
  const profile = account.profile
  if (!profile.displayName || !profile.headline) return 'Start your portfolio with a display name and professional headline.'
  if (!profile.bio && !profile.resume) return 'Import a résumé or write a short professional summary.'
  if (account.visibility !== 'public' && account.visibility !== 'friends') return 'Preview your portfolio, then publish it when it feels ready.'
  return 'Your portfolio is live. Share your unique address with the people you want to reach.'
}

export default function RealmPortal() {
  const panel = useStore(realmUi, state => state.panel)
  const target = useStore(realmUi, state => state.target)
  const online = useStore(realmUi, state => state.online)
  const [mode, setMode] = useState<AuthMode>(() => realmUi.getState().recovery ? 'recovery' : 'signin')
  const [session, setSession] = useState(false)
  const [setupReady, setSetupReady] = useState(passwordRecoveryReady)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [account, setAccount] = useState<Account | null>(null)
  const [settings, setSettings] = useState(defaultSettings)
  const [unavailable, setUnavailable] = useState(false)
  const [checking, setChecking] = useState(Boolean(supabase))
  const [confirmed, setConfirmed] = useState('')
  const [emailChosen, setEmailChosen] = useState(false)
  const [username, setUsername] = useState('')
  const [checkedUsername, setCheckedUsername] = useState<{ name: string; message: string; available: boolean }>()
  const [entering, setEntering] = useState(false)
  const finishAnimation = useRef<() => void>(() => {})
  const motion = useStore(journey, state => state.motion)
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const studioDirty = useRef(false)
  const markStudioDirty = useCallback((dirty: boolean) => { studioDirty.current = dirty }, [])
  const task = useTask()
  const invitationPage = new URLSearchParams(location.search).get('auth') === 'invite'
  const canSetPassword = session && (setupReady || (invitationPage && account?.role === 'admin' && account.verified))

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => { if (element?.open) element.close() }
  }, [])
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [panel])

  useEffect(() => {
    const client = supabase
    if (!client) return
    let current = true
    let sync = 0
    let generation = 0
    const query = new URLSearchParams(location.search)
    const fragment = new URLSearchParams(location.hash.slice(1))
    if (query.has('error') || fragment.has('error')) setConfirmed('Sign-in was cancelled or could not be completed. Try again or continue with email.')
    if (query.get('auth') === 'oauth' && query.has('code')) {
      const showCallbackFailure = () => {
        const url = new URL(location.href)
        if (!current || !url.searchParams.has('code')) return
        url.searchParams.delete('code')
        url.searchParams.delete('sb_flow_id')
        history.replaceState(null, '', url)
        setConfirmed('Sign-in could not be completed. Start a new sign-in in this same browser profile.')
      }
      void client.auth.initialize().then(showCallbackFailure, showCallbackFailure)
    }
    if (query.get('auth') === 'recovery' || query.get('auth') === 'invite') setMode('recovery')
    const synchronize = (signedIn: boolean) => {
      const pending = ++generation
      if (!current) return
      setSession(signedIn)
      if (!signedIn) setAccount(null)
      void Promise.all([getSettings(), signedIn ? getAccount() : Promise.resolve(null)]).then(([available, currentAccount]) => {
        if (!current || pending !== generation) return
        setSettings(available); setAccount(currentAccount); realmUi.setState({ realmGoal: nextRealmGoal(currentAccount) }); setUnavailable(false)
      }).catch(() => { if (current && pending === generation) { setUnavailable(true); setAccount(null) } })
        .finally(() => { if (current && pending === generation) setChecking(false) })
    }
    const { data: { subscription } } = client.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') { setMode('recovery'); setSetupReady(true) }
      if (event === 'SIGNED_OUT' && realmUi.getState().online) {
        void import('../multiplayer/onlineRealm').then(({ stopOnline }) => stopOnline('Your session ended. Solo mode resumed.'))
      }
      window.clearTimeout(sync)
      sync = window.setTimeout(() => synchronize(Boolean(next)), 0)
    })
    void acceptOwnerInvitation().then(accepted => {
      if (current && accepted) { setMode('recovery'); setSetupReady(true) }
    }).catch(error => {
      if (current) setConfirmed(error instanceof Error ? error.message : 'The owner invitation could not be verified.')
    })
    return () => { current = false; window.clearTimeout(sync); subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (panel !== 'account' || !supabase || !account) return
    let valid = true
    void getSettings().then(next => { if (valid) setSettings(next) }).catch(() => {})
    return () => { valid = false }
  }, [panel, account])

  useEffect(() => {
    if (panel !== 'account' || !account?.verified || account.suspended) return
    try {
      const returnPath = localStorage.getItem('ascension.portfolio-return')
      if (!returnPath || !returnPath.startsWith('/')) return
      localStorage.removeItem('ascension.portfolio-return')
      window.location.assign(returnPath)
    } catch { /* Continue in the account panel when browser storage is unavailable. */ }
  }, [panel, account])

  const needsUsername = Boolean(account?.verified && !account.suspended && !account.username && mode !== 'recovery')
  const validUsername = /^[a-z0-9_]{3,30}$/.test(username)
  useEffect(() => {
    if (panel !== 'account' || !needsUsername || !validUsername || !supabase) return
    const client = supabase
    let current = true
    const timeout = window.setTimeout(() => {
      void client.rpc('seeker_username_available', { p_username: username }).then(({ data, error }) => {
        if (current) setCheckedUsername({ name: username, available: data === true && !error,
          message: error ? 'Availability could not be checked.' : data ? 'Username available.' : 'Username is taken or reserved.' })
      })
    }, 300)
    return () => { current = false; window.clearTimeout(timeout) }
  }, [panel, needsUsername, validUsername, username])

  function choose(next: AuthMode) {
    setPassword(''); setConfirmed(''); task.setMessage(''); setMode(next)
  }

  async function submit() {
    const client = requireSupabase()
    if (mode === 'forgot') {
      await dataFrom(client.auth.resetPasswordForEmail(email.trim(), { redirectTo: callback('recovery') }))
      setConfirmed('If the address is registered, check your email for a recovery link.')
    } else if (mode === 'recovery') {
      if (!canSetPassword) throw new Error('Open a fresh recovery link in the browser that requested it.')
      await dataFrom(client.auth.updateUser({ password }))
      const url = new URL(window.location.href)
      url.searchParams.delete('auth')
      history.replaceState(null, '', url)
      realmUi.setState({ recovery: false })
      clearPasswordRecovery()
      setSetupReady(false)
      choose('signin')
      setConfirmed('Password updated.')
    } else if (mode === 'signup') {
      const result = await dataFrom(client.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: callback('verify') } }))
      if (!result?.session) setConfirmed('Check your email to verify the account, then return to sign in.')
    } else {
      await dataFrom(client.auth.signInWithPassword({ email: email.trim(), password }))
      setPassword('')
    }
  }

  const liveAccount = account && account.verified && !account.suspended
  async function enterRealm() {
    if (!realmAvailableHere || !liveAccount || !account.username) return
    setEntering(true)
    const still = motion === 'reduced' || (motion === 'system' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    realmUi.setState({ entryStartedAt: still ? null : performance.now() })
    const animation = new Promise<void>(resolve => {
      finishAnimation.current = () => { realmUi.setState({ entryStartedAt: null }); resolve() }
    })
    const timer = window.setTimeout(() => finishAnimation.current(), still ? 0 : 1350)
    try {
      const { startOnline } = await import('../multiplayer/onlineRealm')
      await Promise.all([startOnline(account.id), animation])
      realmUi.setState({ identity: { username: account.username, admin: account.role === 'admin' } })
      if (!hasCompletedOnboarding(account.username)) realmUi.setState({ onboarding: true })
      closePanel()
    } finally {
      window.clearTimeout(timer)
      finishAnimation.current()
      setEntering(false)
    }
  }
  const enterWhenReady = useEffectEvent(() => {
    if (entryIntent()) {
      entryIntent(false)
      void task.run(enterRealm)
    }
  })
  useEffect(() => {
    if (panel === 'account' && mode !== 'recovery' && liveAccount && account.username && settings.entry_allowed && !settings.maintenance && !online) {
      enterWhenReady()
    }
  }, [panel, mode, liveAccount, account, settings.entry_allowed, settings.maintenance, online])
  const restricted = panel === 'creator' || panel === 'profile'
  const studio = realmAvailableHere && panel === 'profile' && online && Boolean(liveAccount)
  const canLeaveStudio = () => !studio || !studioDirty.current || window.confirm('Leave Seeker Studio and discard your unsaved changes?')
  function dismissPanel() {
    if (canLeaveStudio()) closePanel()
  }
  const heading = panel === 'key' ? 'Key of Realms' : panel === 'creator' ? 'The Creator’s Sanctum' :
    panel === 'profile' ? 'Seeker Studio' : panel === 'meet' ? 'Meet Seekers' : panel === 'friends' ? 'Friends' : panel === 'help' ? 'Help & Controls' : 'Enter the Online Realm'

  return <dialog className={`realm-dialog${studio ? ' studio-dialog' : restricted ? ' realm-dialog--wide' : ''}${entering ? ' realm-entry-dialog' : ''}`} ref={dialog} aria-labelledby="realm-title"
    data-reduced-motion={motion === 'reduced' || undefined}
    onCancel={event => { event.preventDefault(); if (entering) finishAnimation.current(); else dismissPanel() }}>
    <header className="realm-header">
      <div><Crest /><h2 ref={title} tabIndex={-1} id="realm-title">{heading}</h2></div>
      {studio && account && <nav className="studio-top" aria-label="Studio navigation">
        <a href={`/${account.username}${account.visibility === 'public' ? '' : '?preview=1'}`} target="_blank" rel="noreferrer">My Portfolio</a>
        <details className="studio-account"><summary>Account</summary><div className="studio-card">
          <p>@{account.username}</p>
          {account.role === 'admin' && <button type="button" className="quiet-button" onClick={() => {
            if (canLeaveStudio()) realmUi.setState({ panel: 'creator' })
          }}>Creator Dashboard</button>}
          <button type="button" className="quiet-button" onClick={() => {
            if (canLeaveStudio()) void task.run(async () => {
              await (await import('../multiplayer/onlineRealm')).stopOnline()
              closePanel()
            })
          }}>Switch to Solo Mode</button>
        </div></details>
      </nav>}
      {!entering && <button className="content-button" type="button" onClick={dismissPanel}>{studio || (online && panel !== 'account') ? 'Return to Realm' : 'Close'}</button>}
    </header>
    {panel === 'key' && <div className="realm-key-panel">
      <div className="realm-key-seal" aria-hidden="true"><Crest /></div>
      <blockquote>“Beyond the realm of one lies the realm of many.”</blockquote>
      <div className="realm-actions">
        <button type="button" className="content-button content-button--primary" onClick={() => { entryIntent(true); realmUi.setState({ panel: 'account' }) }}>Unlock Online Realm</button>
        <button type="button" className="content-button" onClick={closePanel}>Continue Solo Journey</button>
      </div>
    </div>}
    {panel === 'help' && <div className="realm-help-panel">
      <p className="realm-lead">You are in a shared courtyard. Walk, look around, and approach a Seeker to meet them.</p>
      <div className="realm-help-grid">
        <section className="realm-panel"><h3>Movement</h3><p><kbd>W A S D</kbd> or arrow keys move. Hold <kbd>Shift</kbd> to run. Drag to look and press <kbd>E</kbd> to interact.</p></section>
        <section className="realm-panel"><h3>Create</h3><p>Open Seeker Studio to import a résumé, complete your archives, rotate your avatar and preview the private draft before publishing.</p><button type="button" className="content-button" onClick={() => realmUi.setState({ panel: 'profile' })}>Build My Portfolio</button></section>
        <section className="realm-panel"><h3>Share safely</h3><p>Your draft is private until you publish it. Published portfolios use your unique username address and can be opened without signing in.</p></section>
        <section className="realm-panel"><h3>Need the guide?</h3><p>Replay the short welcome tour whenever you need a reminder.</p><button type="button" className="content-button" onClick={() => { realmUi.setState({ onboarding: true, panel: null }) }}>Replay Welcome Guide</button></section>
      </div>
      <div className="realm-actions"><button type="button" className="content-button content-button--primary" onClick={closePanel}>Return to Realm</button></div>
    </div>}
    {entering && <div className={`realm-transit${motion === 'reduced' ? ' realm-transit--still' : ''}`}><div className="realm-transit-ring" aria-hidden="true" />
      <EntranceEffects />
      <p role="status">Entering the Online Realm</p>
      <button type="button" className="content-button" onClick={() => finishAnimation.current()}>Skip Animation</button>
    </div>}
    {panel === 'account' && !entering && <div className="realm-form">
      {checking && <p role="status">Connecting to the realm…</p>}
      {!supabase || unavailable ? <p role="status">Online services are unavailable. You can continue the solo journey.</p> : null}
      {settings.announcement && <p className="realm-announcement">{settings.announcement}</p>}
      {settings.maintenance && <p role="status">The Online Realm is undergoing maintenance.</p>}
      {supabase && !checking && !unavailable && !account && mode === 'signin' && !emailChosen && <div className="realm-auth-options">
        {(['google', 'linkedin_oidc'] as const).map(provider => <button key={provider} type="button" className="content-button" disabled={task.busy}
          onClick={() => void task.run(async () => {
            await dataFrom(requireSupabase().auth.signInWithOAuth({ provider, options: { redirectTo: callback('oauth') } }))
          })}>Continue with {provider === 'google' ? 'Google' : 'LinkedIn'}</button>)}
        <button type="button" className="content-button" onClick={() => setEmailChosen(true)}>Continue with Email</button>
      </div>}
      {supabase && !checking && !unavailable && (!account || mode === 'recovery') && (emailChosen || mode !== 'signin') && <form className="realm-form" onSubmit={event => {
        event.preventDefault()
        void task.run(submit)
      }}>
        {mode !== 'recovery' && <label className="realm-field">Email<input type="email" autoComplete="email" required maxLength={254}
          value={email} onChange={event => setEmail(event.target.value)} /></label>}
        {mode !== 'forgot' && <label className="realm-field">{mode === 'recovery' ? 'New password' : 'Password'}<input
          type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={mode === 'signin' ? 1 : 8}
          maxLength={128} required value={password} onChange={event => setPassword(event.target.value)} /></label>}
        <div className="realm-actions">
          <button className="content-button content-button--primary" disabled={task.busy || (mode === 'recovery' && !canSetPassword)}>
            {{ signin: 'Sign In', signup: 'Register as Seeker', forgot: 'Send Recovery Link', recovery: 'Set Password' }[mode]}</button>
          {mode !== 'signin' && <button type="button" className="content-button" onClick={() => choose('signin')}>Back to Sign In</button>}
          {mode === 'signin' && <>
            {settings.registration_enabled && <button type="button" className="content-button" onClick={() => choose('signup')}>Register as Seeker</button>}
            <button type="button" className="content-button" onClick={() => choose('forgot')}>Forgot Password</button>
          </>}
        </div>
        {mode === 'recovery' && !canSetPassword && !confirmed && <p role="status">Open the verification or recovery link from your email.</p>}
      </form>}
      {needsUsername && <form className="realm-form" onSubmit={event => {
        event.preventDefault()
        void task.run(async () => {
          const updated = parseAccount(await dataFrom(requireSupabase().rpc('claim_seeker_username', { p_username: username })))
          if (updated?.username !== username) throw new Error('Username could not be confirmed.')
          setAccount(updated); realmUi.setState({ realmGoal: nextRealmGoal(updated) })
        })
      }}>
        <h3>Create Your Seeker Identity</h3>
        <label className="realm-field">Username<input value={username} autoComplete="username" autoCapitalize="none" spellCheck={false}
          maxLength={30} required pattern="[a-z0-9_]{3,30}" onChange={event => setUsername(event.target.value)} /></label>
        <p role="status">{!validUsername ? 'Use 3–30 lowercase letters, numbers, or underscores.' :
          checkedUsername?.name === username ? checkedUsername.message : 'Checking availability…'}</p>
        {validUsername && <p>Portfolio address preview <code>{location.origin}/{username}</code></p>}
        <button className="content-button content-button--primary" disabled={task.busy || checkedUsername?.name !== username || !checkedUsername.available}>Continue</button>
        {account?.role === 'admin' && <button type="button" className="content-button" onClick={() => realmUi.setState({ panel: 'creator' })}>Creator Dashboard</button>}
      </form>}
      {account && mode !== 'recovery' && !needsUsername && <>
        <p className="realm-lead">{account.role === 'admin' ? 'Creator account' : 'Seeker account'}{account.username && ` · @${account.username}`}</p>
        {account.suspended ? <p role="status">This account is suspended from the Online Realm.</p> :
          !account.verified ? <p role="status">Verify your email before entering the Online Realm.</p> : null}
        {liveAccount && !settings.online_enabled && !settings.maintenance &&
          <p>{settings.entry_allowed ? 'Restricted Realm access is active for your account.' : 'The Online Realm is closed to the public.'}</p>}
        <div className="realm-actions">
          {realmAvailableHere && liveAccount && <button type="button" className="content-button content-button--primary"
            disabled={task.busy || !settings.entry_allowed || settings.maintenance || online} onClick={() => void task.run(enterRealm)}>{online ? 'Online Realm Active' : 'Enter Online Realm'}</button>}
          {liveAccount && account.role === 'admin' && <button type="button" className="content-button"
            onClick={() => realmUi.setState({ panel: 'creator' })}>Creator Dashboard</button>}
          {online && <button type="button" className="content-button" onClick={() => void task.run(async () => {
            const { stopOnline } = await import('../multiplayer/onlineRealm')
            await stopOnline()
            closePanel()
          })}>Leave Online Realm</button>}
          <button type="button" className="content-button" onClick={() => void task.run(async () => {
            if (online) await (await import('../multiplayer/onlineRealm')).stopOnline()
            await dataFrom(requireSupabase().auth.signOut({ scope: 'local' }))
          })}>Logout</button>
        </div>
      </>}
      <button type="button" className="quiet-button realm-return" onClick={() => {
        if (online) void import('../multiplayer/onlineRealm').then(({ stopOnline }) => stopOnline())
        closePanel()
      }}>Continue Solo Journey</button>
      {(task.message || confirmed) && <p role="status">{task.message || confirmed}</p>}
    </div>}
    {restricted && !online && <button type="button" className="quiet-button realm-return" onClick={() => realmUi.setState({ panel: 'account' })}>Back to Account</button>}
    {studio && account && <SeekerProfile key={account.id} account={account} update={next => { setAccount(next); realmUi.setState({ realmGoal: nextRealmGoal(next) }) }} onDirtyChange={markStudioDirty} />}
    {panel === 'profile' && !studio && <p role="status">Enter the Online Realm to open Seeker Studio.</p>}
    {panel === 'creator' && liveAccount && account.role === 'admin' && <Suspense fallback={<p role="status">Opening the Sanctum…</p>}>
      <CreatorSanctum owner={account.id} />
    </Suspense>}
    {panel === 'friends' && online && <FriendsPanel close={closePanel} />}
    {restricted && !liveAccount && <p role="status">This account cannot open the selected view.</p>}
    {panel === 'meet' && online && (target ? <MeetSeeker id={target} close={closePanel} /> : <div className="realm-panel realm-meet-empty">
      <h3>Meet Seekers</h3><p>Walk toward a glowing avatar in the courtyard. Their username will appear when you are close enough to say hello.</p><button type="button" className="content-button" onClick={closePanel}>Return to Realm</button>
    </div>)}
  </dialog>
}
