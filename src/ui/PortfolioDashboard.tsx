import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { essences, findEssence } from '../content/essences'
import type { Essence, EssenceId } from '../content/essences'
import { usePortfolio } from '../content/publishedPortfolio'
import { journey } from '../state/journey'
import { Crest } from './Ornaments'
import { PortfolioSection } from './PortfolioSection'
import { MasterRotation } from './MasterRotation'
import './portfolio-dashboard.css'

const sigils: Record<EssenceId, string> = {
  education: 'M12 5c-3-2-6-3-10-2v15c4-1 7 0 10 2 3-2 6-3 10-2V3c-4-1-7 0-10 2v15M5 7c2 0 3 0 5 1m4 0c2-1 3-1 5-1',
  projects: 'M12 2 22 7.5v9L12 22l-10-5.5v-9L12 2zm0 20V13M2 7.5l10 5.6 10-5.6M7 4.8l10 5.5',
  experience: 'M5 2h14M5 22h14M7 2v3c0 4 3 5 5 7-2 2-5 3-5 7v3m10-20v3c0 4-3 5-5 7 2 2 5 3 5 7v3M9 19l3-3 3 3H9Z',
  'technical-skills': 'M8 6 2 12l6 6m8-12 6 6-6 6M14 3l-4 18',
  achievements: 'M7 3h10v5c0 4-2 7-5 7s-5-3-5-7V3Zm0 2H3v2c0 3 2 4 5 4m9-6h4v2c0 3-2 4-5 4m-4 4v5m-5 2h10',
  leadership: 'M2 7l5 4 5-7 5 7 5-4-3 11H5L2 7zm3 14h14',
  vision: 'm12 2 2.8 6.5 7 .7-5.3 4.7 1.6 7L12 17.3 5.9 21l1.6-7.1L2.2 9.2l7-.7L12 2Z',
}

export function EssenceSeal({ essence }: { essence: Essence }) {
  return <span className="dashboard-seal" aria-hidden="true" style={{ '--essence': essence.color } as CSSProperties}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <path d={sigils[essence.id]} />
    </svg>
  </span>
}

type Selection = { section: EssenceId; project?: string }

function DashboardArchive({ selection, close }: { selection: Selection; close: () => void }) {
  const panel = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const essence = findEssence(selection.section)!
  const section = usePortfolio().sections[essence.id]
  useEffect(() => {
    const dialog = panel.current
    if (!dialog) return
    dialog.showModal()
    heading.current?.focus({ preventScroll: true })
    return () => { if (dialog.open) dialog.close() }
  }, [])
  return <dialog className="sacred-archive dashboard-archive" ref={panel} aria-labelledby="dashboard-archive-title"
    style={{ '--archive-accent': essence.color } as CSSProperties} onCancel={(event) => { event.preventDefault(); close() }}>
    <div className="archive-art" aria-hidden="true"><span className="archive-seal"><Crest /></span></div>
    <header className="archive-heading"><div>
      <p className="eyebrow">{essence.section} · {essence.name}</p>
      <h2 tabIndex={-1} ref={heading} id="dashboard-archive-title">{section.archiveTitle}</h2>
    </div></header>
    <div className="archive-scroll" tabIndex={0} role="region" aria-label={essence.section}>
      <PortfolioSection section={section} initialProject={selection.project} />
    </div>
    <footer className="archive-actions"><button className="content-button" type="button" onClick={close}>Close Archive</button></footer>
  </dialog>
}

export function PortfolioDashboard({ live = false, completed, claimed, onContinue, onReplay, onRestart, fallback = false, audioControl }: {
  live?: boolean; completed: boolean; claimed: number; onContinue?: () => void; onReplay?: () => void;
  onRestart?: () => void; fallback?: boolean; audioControl?: ReactNode
}) {
  const { profile, sections, academicHighlight } = usePortfolio()
  const projects = sections.projects.projects?.filter(project => project.featured !== false).slice(0, 3) ?? []
  const [selection, setSelection] = useState<Selection | null>(null)
  const detailTrigger = useRef<HTMLButtonElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])

  function open(selection: Selection, trigger: HTMLButtonElement) {
    detailTrigger.current = trigger
    setSelection(selection)
  }

  function close() {
    setSelection(null)
    requestAnimationFrame(() => detailTrigger.current?.focus({ preventScroll: true }))
  }

  return <div className={`master-dashboard${live ? ' master-dashboard--live' : ''}`}>
    <header className="dashboard-topbar">
      <a className="dashboard-brand" href="#" onClick={live ? journey.getState().leave : undefined}>
        <Crest /><span>The Ascension<small>From Learner to Master</small></span>
      </a>
      <nav aria-label="Portfolio navigation">
        <a href="#" onClick={live ? journey.getState().leave : undefined}>Home</a>
        {onContinue ? <button onClick={onContinue} type="button">Journey</button> : <a href="#">Journey</a>}
        {live ? <button type="button" onClick={(event) => open({ section: 'education' }, event.currentTarget)}>Archives</button> : <a href="#portfolio-education">Archives</a>}
        <a href="#portfolio">Portfolio</a>
        {profile.resume && <a href={profile.resume.href} download={profile.resume.fileName}>Résumé</a>}
        {profile.email && <a href={`mailto:${profile.email}`}>Contact</a>}
      </nav>
      {audioControl}
    </header>
    <div className="dashboard-grid">
      <section className="dashboard-panel dashboard-identity" aria-labelledby="dashboard-name">
        <div className="dashboard-profile">
          {profile.photo ? <img className="seeker-photo" src={profile.photo} alt="" /> : <div className="dashboard-emblem" aria-hidden="true"><Crest /></div>}
          <div><h1 id="dashboard-name" tabIndex={-1} ref={title}>{profile.displayName}</h1><p>{profile.title}</p></div>
        </div>
        <p className="dashboard-tagline">{profile.tagline}</p>
        {profile.biography && <p className="dashboard-availability">{profile.biography}</p>}
        <p className="dashboard-availability">{profile.availability}</p>
        <div className="dashboard-archives" aria-label="Portfolio sections">
          {essences.map((essence) => <button className="dashboard-archive-link" type="button" key={essence.id}
            onClick={(event) => open({ section: essence.id }, event.currentTarget)}>
            <EssenceSeal essence={essence} />
            <span><strong>{sections[essence.id].archiveTitle}</strong><small>{essence.section}</small></span><span aria-hidden="true">›</span>
          </button>)}
        </div>
        <p className="dashboard-stats">
          {academicHighlight && <span>{academicHighlight.value} CGPA <small>{academicHighlight.verification === 'reported' ? '· reported' : ''}</small></span>}
          <span>{projects.length} flagship projects</span>
        </p>
      </section>
      <section className="dashboard-master" aria-labelledby="dashboard-master-title">
        {live ? <MasterRotation /> : <div className="dashboard-portrait" role="img" aria-label="Faceless Master in celestial gold armor" />}
        <div className="dashboard-master-caption">
          <h2 id="dashboard-master-title">The Master</h2>
          <p>{completed ? 'Seven Essences Awakened' : 'From Learner to Master'}</p>
          <ul className="dashboard-essences">{essences.map((essence) => <li key={essence.id}><EssenceSeal essence={essence} /><span>{essence.name}</span></li>)}</ul>
          {completed ? <strong>{claimed}/{essences.length} Awakenings Complete</strong> : <strong>Seven Sacred Essences</strong>}
        </div>
      </section>
      <aside className="dashboard-sidebar" aria-label="Projects and professional links">
        <section className="dashboard-panel dashboard-featured">
          <header><h2>Featured Projects</h2>
            <button type="button" onClick={(event) => open({ section: 'projects' }, event.currentTarget)}>View All <span aria-hidden="true">→</span></button>
          </header>
          {projects.map((project, index) => {
            const essence = essences[[1, 3, 0][index % 3]]
            return <article className="dashboard-project" key={project.id} style={{ '--essence': essence.color } as CSSProperties}>
              <div className="dashboard-project-head"><EssenceSeal essence={essence} />
                <button type="button" onClick={(event) => open({ section: 'projects', project: project.id }, event.currentTarget)}>{project.name}</button>
                {(project.role || project.status) && <span className="dashboard-role">{project.role || project.status}</span>}
                <div className="dashboard-project-actions">
                  {project.demo && <a href={project.demo} aria-label={`${project.name} website`} target="_blank" rel="noreferrer">↗</a>}
                  {project.source && <a href={project.source} aria-label={`${project.name} source on GitHub`} target="_blank" rel="noreferrer">&lt;/&gt;</a>}
                </div>
              </div>
              <p>{project.overview}</p>
              <ul className="dashboard-tags">{project.technology.slice(0, 4).map((name) => <li key={name}>{name}</li>)}</ul>
            </article>
          })}
        </section>
        <section className="dashboard-panel dashboard-quick">
          <h2>Quick Access</h2>
          <div>
            {profile.resume && <a href={profile.resume.href} download={profile.resume.fileName}>Download résumé</a>}
            {profile.github && <a href={profile.github} target="_blank" rel="noreferrer">GitHub</a>}
            {profile.linkedin && <a href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
            {profile.websites?.map(href => <a key={href} href={href} rel="noreferrer" target="_blank">{new URL(href).hostname}</a>)}
            {profile.email && <a href={`mailto:${profile.email}`}>Contact</a>}
          </div>
        </section>
      </aside>
    </div>
    <footer className="dashboard-footer">
      {sections.vision.closing && <blockquote>“{sections.vision.closing}”</blockquote>}
      {fallback && <div className="portfolio-intro dashboard-fallback"><p role="status">The 3D scene is unavailable. The portfolio and archives are available here.</p></div>}
      <div>
        {onContinue && <button className="content-button content-button--primary" type="button" onClick={onContinue}>Continue Exploring</button>}
        {onReplay && <button className="content-button" type="button" onClick={onReplay}>Replay Ascension</button>}
        <a className="content-button" href="#portfolio">View Full Portfolio</a>
        {onRestart && <button className="content-button" type="button" onClick={onRestart}>Restart Journey</button>}
      </div>
    </footer>
    {selection && <DashboardArchive key={`${selection.section}-${selection.project ?? ''}`} selection={selection} close={close} />}
  </div>
}
