import { createRoot } from 'react-dom/client'
import { App } from './components/App'
import { initializePersonalPortfolio } from './content/publishedPortfolio'
import { initializePersonalJourney } from './state/journey'
import { PortfolioAccess } from './ui/PortfolioAccess'
import './ui/styles.css'

const root = createRoot(document.getElementById('root')!)
const path = location.pathname.replace(/^\/|\/$/g, '')
if (!path || path === 'ganeshvanamala') root.render(<App />)
else {
  root.render(<main className="portfolio-view"><p role="status">Opening portfolio…</p></main>)
  const preview = new URLSearchParams(location.search).has('preview')
  void import('./content/personalPortfolio').then(({ loadPersonalPortfolio }) => loadPersonalPortfolio(path, preview)).then(result => {
    if (!result) {
      root.render(<main className="portfolio-view"><h1>Portfolio Not Found</h1><a href="/">Return to The Ascension</a></main>)
      return
    }
    if ('accessDenied' in result) {
      root.render(<PortfolioAccess username={result.username} signInRequired={result.accessDenied === 'sign-in'} />)
      return
    }
    initializePersonalJourney(preview ? `${result.id}.preview` : result.id)
    initializePersonalPortfolio(result.portfolio)
    document.title = `${result.portfolio.profile.displayName} · The Ascension`
    document.querySelector('meta[name="description"]')?.setAttribute('content', result.portfolio.profile.biography || result.portfolio.profile.title)
    root.render(<App />)
  }).catch(() => root.render(<main className="portfolio-view"><h1>Portfolio Unavailable</h1><a href="/">Return to The Ascension</a></main>))
}
