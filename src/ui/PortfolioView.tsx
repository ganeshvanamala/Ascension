import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { useStore } from 'zustand'
import { essences } from '../content/essences'
import { usePortfolio } from '../content/publishedPortfolio'
import { PortfolioSection } from './PortfolioSection'
import { EssenceSeal } from './PortfolioDashboard'
import { journey } from '../state/journey'
import { useReducedMotion } from '../utils/useReducedMotion'
import { Crest } from './Ornaments'
import { resetPortfolioCard, tiltPortfolioCard } from './portfolioCard'
import './portfolio-library.css'

export function PortfolioView({ fallback }: { fallback: boolean }) {
  const { profile, sections } = usePortfolio()
  const reduced = useReducedMotion(useStore(journey, (state) => state.motion))
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const scroll = () => {
      const target = window.location.hash.slice(1)
      if (target === 'portfolio') {
        window.scrollTo(0, 0)
        title.current?.focus({ preventScroll: true })
      }
      else document.getElementById(target)?.scrollIntoView()
    }
    scroll()
    window.addEventListener('hashchange', scroll)
    return () => window.removeEventListener('hashchange', scroll)
  }, [])
  return (
    <main className={`portfolio-library${reduced ? ' portfolio-library--still' : ''}`}>
      <div className="library-toolbar">
        <a href="#" className="library-brand"><Crest /><span>The Ascension</span></a>
        <nav aria-label="Site navigation"><a href="#">Back to Entrance</a>{profile.email && <a href={`mailto:${profile.email}`}>Contact</a>}</nav>
      </div>
      <div className="portfolio-view library-content">
        <header className="portfolio-intro library-profile">
          <div>{profile.photo && <img className="seeker-photo" src={profile.photo} alt="" />}<h1 ref={title} tabIndex={-1}>{profile.displayName}</h1><p>{profile.title}</p></div>
          <div>
            <p className="library-tagline">{profile.tagline}</p>
            {profile.biography && <p>{profile.biography}</p>}
            <p className="library-availability">{profile.availability}</p>
            <div className="library-contact">
              {profile.github && <a href={profile.github} rel="noreferrer" target="_blank">GitHub</a>}
              {profile.linkedin && <a href={profile.linkedin} rel="noreferrer" target="_blank">LinkedIn</a>}
              {profile.websites?.map(href => <a key={href} href={href} rel="noreferrer" target="_blank">{new URL(href).hostname}</a>)}
              {profile.email && <a href={`mailto:${profile.email}`}>{profile.email}</a>}
              {profile.resume && <a href={profile.resume.href} download={profile.resume.fileName}>Download résumé</a>}
            </div>
          </div>
          {fallback && <p role="status">The 3D scene is unavailable. The full portfolio is available here.</p>}
        </header>
        <nav className="library-orb-index" aria-label="Portfolio sections">
          {essences.map((essence) => (
            <a className="library-orb-link" key={essence.id} href={`#portfolio-${essence.id}`} data-art={essence.id}
              style={{ '--essence': essence.color } as CSSProperties}
              onPointerMove={reduced ? undefined : tiltPortfolioCard} onPointerLeave={resetPortfolioCard}>
              <span className="library-card-art" aria-hidden="true" />
              <span className="library-orb-stage" aria-hidden="true">
                <span className="library-orb-orbit" />
                <span className="library-orb-ball"><EssenceSeal essence={essence} /></span>
                <span className="library-orb-orbit library-orb-orbit--front" />
                <span className="library-orb-pool" />
              </span>
              <span className="library-orb-title">{essence.section}</span><small>{essence.name}</small>
            </a>
          ))}
        </nav>
        {essences.map((essence) => (
          <section className="portfolio-section library-section" key={essence.id} id={`portfolio-${essence.id}`} data-art={essence.id}
            style={{ '--archive-accent': essence.color, '--essence': essence.color } as CSSProperties}>
            <header className="library-section-heading">
              <span className="library-card-art library-section-art" aria-hidden="true" />
              <EssenceSeal essence={essence} />
              <div><p className="eyebrow">{essence.section}</p><h2>{sections[essence.id].archiveTitle}</h2></div>
            </header>
            <PortfolioSection section={sections[essence.id]} illustrated />
          </section>
        ))}
      </div>
    </main>
  )
}
