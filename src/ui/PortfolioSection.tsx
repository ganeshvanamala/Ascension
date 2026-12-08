import { useEffect, useRef, useState } from 'react'
import type { PortfolioSectionData } from '../content/portfolio'
import { resetPortfolioCard, tiltPortfolioCard } from './portfolioCard'

type Project = NonNullable<PortfolioSectionData['projects']>[number]
type PortfolioMedia = NonNullable<Project['gallery']>

function Items({ items }: { items: readonly string[] }) {
  return <ul className="content-list">{items.map((item) => <li key={item}>{item}</li>)}</ul>
}

function MediaGallery({ media }: { media: PortfolioMedia }) {
  return <div className="content-media">{media.map((item) => (
    <figure key={item.src}>
      {item.kind === 'image' ? <img src={item.src} loading="lazy" alt={item.label} /> : <iframe src={item.src} loading="lazy" title={item.label} />}
      <figcaption><a href={item.src} target="_blank" rel="noreferrer">{item.label}</a></figcaption>
    </figure>
  ))}</div>
}

function ProjectCatalog({ projects, initialProject, illustrated }: { projects: readonly Project[]; initialProject?: string; illustrated?: boolean }) {
  const [active, setActive] = useState<string | null>(initialProject ?? null)
  const detail = useRef<HTMLHeadingElement>(null)
  const last = useRef<string | null>(null)
  const cards = useRef(new Map<string, HTMLButtonElement>())
  const project = projects.find(({ id }) => id === active)

  useEffect(() => {
    if (active) detail.current?.focus()
    else if (last.current) cards.current.get(last.current)?.focus()
  }, [active])

  if (!project) return <ul className="project-grid">{projects.map((item) => (
    <li key={item.id}>
      <button className={`project-card${illustrated ? ' library-project-card' : ''}`} data-art={illustrated ? item.id : undefined}
        onPointerMove={illustrated ? tiltPortfolioCard : undefined} onPointerLeave={illustrated ? resetPortfolioCard : undefined}
        type="button" ref={(node) => {
        if (node) cards.current.set(item.id, node)
        else cards.current.delete(item.id)
      }} onClick={() => { last.current = item.id; setActive(item.id) }}>
        {illustrated && <span className="library-project-visual" aria-hidden="true">
          <span className="library-card-art" />
          <span className="library-project-prism"><i /><i /><i /></span>
        </span>}
        <span className="project-category">{item.category}</span>
        <span className="project-name">{item.name}</span>
        {item.role && <span className="project-role">{item.role}</span>}
        <span>{item.overview}</span>
        <span className="project-action">View project <span aria-hidden="true">↗</span></span>
      </button>
    </li>
  ))}</ul>

  return <article className="project-detail">
    <h3 className="project-detail-title" ref={detail} tabIndex={-1}>{project.name}</h3>
    <p className="project-category">{[project.role, project.category, project.status].filter(Boolean).join(' · ')}</p>
    <div className="content-actions">
      <button type="button" className="content-button" onClick={() => setActive(null)}>Back to Projects</button>
      {project.demo && <a className="content-button content-button--primary" href={project.demo} target="_blank" rel="noreferrer">Live Demo</a>}
      {project.source && <a className="content-button" href={project.source} target="_blank" rel="noreferrer">View Source Code</a>}
    </div>
    <p>{project.overview}</p>
    <div className="content-grid">
      {project.problem && <section><h4>Problem</h4><p>{project.problem}</p></section>}
      {project.solution && <section><h4>Solution</h4><p>{project.solution}</p></section>}
      {project.features.length > 0 && <section><h4>Key features</h4><Items items={project.features} /></section>}
      {project.technology.length > 0 && <section><h4>Technology stack</h4><ul className="content-tags">{project.technology.map((item) => <li key={item}>{item}</li>)}</ul></section>}
      {!!project.contributions?.length && <section><h4>Individual contributions</h4><Items items={project.contributions} /></section>}
      {project.architecture && <section><h4>System architecture</h4><p>{project.architecture}</p></section>}
      {!!project.impact?.length && <section><h4>Team-reported impact</h4><Items items={project.impact} /></section>}
      {project.challenges && <section><h4>Challenges and outcomes</h4><p>{project.challenges}</p></section>}
    </div>
    {!!project.gallery?.length && <section><h4>Screenshots</h4><MediaGallery media={project.gallery} /></section>}
  </article>
}

export function PortfolioSection({ section, initialProject, illustrated }: { section: PortfolioSectionData; initialProject?: string; illustrated?: boolean }) {
  return <div className="portfolio-content">
    {section.intro && <p className="section-intro">{section.intro}</p>}
    {section.projects && <ProjectCatalog projects={section.projects} initialProject={initialProject} illustrated={illustrated} />}
    {section.entries && <ul className={section.timeline ? 'content-timeline' : 'content-grid content-cards'}>
      {section.entries.map((entry) => <li key={entry.title}>
        {entry.dates && <p className="content-date">{entry.dates}</p>}
        <h3>{entry.title}</h3>
        {entry.context && <p className="content-meta">{entry.context}</p>}
        {entry.description && <p>{entry.description}</p>}
        {entry.items && <Items items={entry.items} />}
        {!!entry.media?.length && <MediaGallery media={entry.media} />}
        {entry.verification && <a className="text-link" href={entry.verification.href} target="_blank" rel="noreferrer">{entry.verification.label}</a>}
      </li>)}
    </ul>}
    {section.groups && <div className="content-grid content-groups">{section.groups.map((group) => (
      <section key={group.title}><h3>{group.title}</h3><Items items={group.items} /></section>
    ))}</div>}
    {section.closing && <blockquote>{section.closing}</blockquote>}
  </div>
}
