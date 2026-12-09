import { useSyncExternalStore } from 'react'
import { supabaseConfig } from '../lib/supabaseConfig'
import { httpsUrl, record, replaceMedia, storagePaths, stringList, text } from '../services/documents'
import { essences } from './essences'
import { portfolioProvider } from './portfolio'
import type { Media, PortfolioContent, PortfolioEntry, PortfolioSectionData, Project } from './portfolio'

function collect<T>(value: unknown, transform: (row: Record<string, unknown>) => T | undefined): T[] {
  return Array.isArray(value) ? value.slice(0, 200).flatMap(item => {
    const result = transform(record(item))
    return result === undefined ? [] : [result]
  }) : []
}

function media(value: unknown): Media[] {
  return collect<Media>(value, ({ kind, src, label }) => {
    const url = mediaUrl(src)
    return (kind === 'image' || kind === 'pdf') && url ? { kind, src: url, label: text(label, 160) } : undefined
  })
}

function mediaUrl(value: unknown) {
  const secure = httpsUrl(value)
  if (secure) return secure
  const prefix = supabaseConfig && `${supabaseConfig.url}/storage/v1/object/sign/`
  return import.meta.env.DEV && prefix && typeof value === 'string' && value.startsWith(prefix) ? value : undefined
}

function resumeUrl(value: unknown, fileName: string) {
  const href = mediaUrl(value)
  if (!href || !supabaseConfig || !href.startsWith(`${supabaseConfig.url}/storage/v1/object/sign/`)) return href
  const url = new URL(href)
  url.searchParams.set('download', fileName)
  return url.href
}

function section(data: unknown): PortfolioSectionData | undefined {
  const value = record(data)
  const archiveTitle = text(value.archiveTitle, 160)
  if (!archiveTitle) return undefined
  return {
    archiveTitle, intro: text(value.intro), closing: text(value.closing), timeline: value.timeline === true,
    entries: collect<PortfolioEntry>(value.entries, entry => {
      const title = text(entry.title, 160)
      if (!title) return undefined
      const verification = record(entry.verification)
      const link = httpsUrl(verification.href)
      return { title, context: text(entry.context), dates: text(entry.dates, 160), description: text(entry.description),
        items: stringList(entry.items), media: media(entry.media),
        verification: link ? { href: link, label: text(verification.label, 160) } : undefined }
    }),
    groups: collect(value.groups, group => typeof group.title === 'string' ? { title: text(group.title, 160), items: stringList(group.items) } : undefined),
    projects: collect<Project>(value.projects, project => {
      const id = text(project.id, 80), name = text(project.name, 160)
      if (!/^[a-z0-9][a-z0-9-]*$/.test(id) || !name) return undefined
      return { id, name, category: text(project.category, 160), overview: text(project.overview), description: text(project.description),
        role: ['codefora','kampuskart'].includes(id) ? 'Founder' : text(project.role, 120), status: text(project.status, 80),
        featured: project.featured !== false, problem: text(project.problem), solution: text(project.solution), architecture: text(project.architecture),
        challenges: text(project.challenges), contributions: stringList(project.contributions), impact: stringList(project.impact),
        features: stringList(project.features), technology: stringList(project.technology), gallery: media(project.gallery),
        demo: httpsUrl(project.demo), source: ['su-ai','suai'].includes(id) || name.replace(/[^a-z0-9]/gi,'').toLowerCase() === 'suai'
          ? undefined : httpsUrl(project.source) }
    }),
  }
}

export function normalizePortfolio(value: unknown): PortfolioContent | undefined {
  const document = record(value), profile = record(document.profile)
  const email = text(profile.email, 150)
  if (document.schemaVersion !== 2 || !text(profile.displayName) || !text(profile.title) || !/^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(email)) return undefined
  const sections = record(document.sections)
  const entries = essences.map(({ id }) => [id, section(sections[id])] as const)
  if (entries.some(([, data]) => !data)) return undefined
  const resume = record(profile.resume)
  const fileName = text(resume.fileName, 150) || 'Resume.pdf'
  const resumeLink = resumeUrl(resume.href, fileName)
  const highlight = record(document.academicHighlight)
  return {
    schemaVersion: 2,
    profile: {
      displayName: text(profile.displayName, 160), title: text(profile.title, 180), tagline: text(profile.tagline),
      biography: text(profile.biography), availability: text(profile.availability), email,
      github: httpsUrl(profile.github) ?? '', linkedin: httpsUrl(profile.linkedin) ?? '',
      resume: resumeLink ? { href: resumeLink, fileName } : undefined,
    },
    academicHighlight: highlight.verification === 'reported' || highlight.verification === 'verified'
      ? { value: text(highlight.value, 120), verification: highlight.verification } : undefined,
    sections: Object.fromEntries(entries) as PortfolioContent['sections'],
  }
}

const fallback = portfolioProvider.getPortfolio()
const listeners = new Set<() => void>()
let current = fallback
let personalRoute = false
let revision: string | undefined
let refreshAfter = 0
let request: Promise<void> | undefined
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
const snapshot = () => current

function assign(value: PortfolioContent) {
  if (current === value) return
  current = value
  for (const listener of listeners) listener()
}

export function initializePersonalPortfolio(content: PortfolioContent) {
  personalRoute = true
  assign(content)
}

async function signedMedia(content: unknown, url: string, key: string) {
  const paths = storagePaths(content)
  if (!paths.length) return content
  const response = await fetch(`${url}/storage/v1/object/sign/ascension-media`, {
    method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ paths, expiresIn: 300 }), signal: AbortSignal.timeout(8000),
  })
  const urls = new Map<string, string>()
  if (response.ok) {
    const records: unknown = await response.json()
    if (Array.isArray(records)) for (const item of records) {
      const row = record(item)
      const path = text(row.path)
      const signed = text(row.signedURL ?? row.signedUrl)
      if (paths.includes(path) && signed.startsWith('/object/sign/')) urls.set(path, `${url}/storage/v1${signed}`)
    }
  }
  return replaceMedia(content, urls)
}

export function refreshPublishedPortfolio(force = false): Promise<void> {
  if (!supabaseConfig || personalRoute) return Promise.resolve()
  if (request && !force) return request
  const { url, key } = supabaseConfig
  const refresh = async () => {
    try {
      const response = await fetch(`${url}/rest/v1/portfolio_publications?slug=eq.owner&select=content,updated_at`, {
        headers: { apikey: key }, cache: 'no-store', signal: AbortSignal.timeout(7000),
      })
      if (!response.ok) throw new Error('Publication unavailable')
      const rows: unknown = await response.json()
      const row = record(Array.isArray(rows) ? rows[0] : undefined)
      const nextRevision = text(row.updated_at)
      if (nextRevision && nextRevision === revision && Date.now() < refreshAfter && !force) return
      const value = row.content ? normalizePortfolio(await signedMedia(row.content, url, key)) : undefined
      revision = value ? nextRevision : undefined
      refreshAfter = Date.now() + 180_000
      assign(value || fallback)
    } catch {
      revision = undefined
      assign(fallback)
    }
  }
  const next = (request ?? Promise.resolve()).then(refresh)
  request = next
  void next.finally(() => { if (request === next) request = undefined })
  return next
}

export function usePortfolio() {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}
