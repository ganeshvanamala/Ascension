import { useEffect, useState } from 'react'
import { RealmReturnLink } from '../features/realm/RealmReturnLink'

const returnKey = 'ascension.portfolio-return'

export function PortfolioAccess({ username, signInRequired }: { username: string; signInRequired: boolean }) {
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const meta = document.querySelector('meta[name="robots"]') ?? document.createElement('meta')
    meta.setAttribute('name', 'robots'); meta.setAttribute('content', 'noindex,nofollow,noarchive')
    document.head.appendChild(meta)
    return () => { if (meta.parentElement) meta.parentElement.removeChild(meta) }
  }, [])
  function signIn() {
    setBusy(true)
    try { localStorage.setItem(returnKey, `${location.pathname}${location.search}${location.hash}`) } catch { /* The root sign-in flow still works for this visit. */ }
    location.assign('/?auth=oauth')
  }
  return <main className="portfolio-access portfolio-view">
    <RealmReturnLink />
    <div className="portfolio-access-seal" aria-hidden="true">✦</div>
    <p className="eyebrow">A Sealed Journey</p>
    <h1>{signInRequired ? 'This portfolio is protected' : 'This journey is not shared with you yet'}</h1>
    <p>{signInRequired ? `@${username} chose a Friends Only or Private journey. Sign in to check your friendship access.` : `@${username} has not granted your account access to this journey.`}</p>
    {signInRequired && <button type="button" className="content-button content-button--primary" disabled={busy} onClick={signIn}>{busy ? 'Opening Sign In…' : 'Sign In to Continue'}</button>}
    <a className="content-button" href="/">Return to The Ascension</a>
  </main>
}
