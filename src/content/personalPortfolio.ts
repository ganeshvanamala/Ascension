import { parseProfile, parseAvatar } from '../features/realm/accountData'
import { dataFrom, requireSupabase } from '../lib/supabase'
import { supabaseConfig } from '../lib/supabaseConfig'
import { record, uuidPattern } from '../services/documents'
import { essences } from './essences'
import type { PortfolioContent, PortfolioSectionData } from './portfolio'

export type PersonalPortfolioResult = { id: string; portfolio: PortfolioContent } | { accessDenied: 'sign-in' | 'friends'; username: string }

export const usernamePattern = /^[a-z0-9_]{3,30}$/

async function signedSeekerMedia(bucket: 'ascension-photos' | 'ascension-seeker-resumes', path: string, accessToken?: string) {
  if (!supabaseConfig || !/^storage:[a-f0-9-]{36}\/[a-f0-9-]{36}\.(png|webp|jpg|pdf)$/.test(path)) return undefined
  const { url, key } = supabaseConfig
  try {
    const response = await fetch(`${url}/storage/v1/object/sign/${bucket}/${path.slice(8)}`, {
      method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
      body: JSON.stringify({ expiresIn: 300 }), signal: AbortSignal.timeout(3500),
    })
    const signed = response.ok ? record(await response.json()).signedURL : undefined
    return typeof signed === 'string' && signed.startsWith(`/object/sign/${bucket}/`) ? `${url}/storage/v1${signed}` : undefined
  } catch { return undefined }
}

export async function loadPersonalPortfolio(username: string, preview: boolean): Promise<PersonalPortfolioResult | undefined> {
  if (!supabaseConfig || !usernamePattern.test(username)) return undefined
  let row: Record<string, unknown>
  let photoToken: string | undefined
  if (preview) {
    const client = requireSupabase()
    const { data: { session } } = await client.auth.getSession()
    if (!session) return undefined
    photoToken = session.access_token
    row = record(await dataFrom(client.rpc('preview_seeker_journey', { p_username: username })))
  } else {
    const access = record(await dataFrom(requireSupabase().rpc('portfolio_access', { p_username: username })))
    if (access.found !== true) return undefined
    if (access.allowed !== true) return { accessDenied: access.requires_auth === true ? 'sign-in' : 'friends', username }
    const { url, key } = supabaseConfig
    const { data: { session } } = await requireSupabase().auth.getSession()
    const query = new URLSearchParams({ username: `eq.${username}`, select: 'id,data,appearance,updated_at', limit: '1' })
    const response = await fetch(`${url}/rest/v1/seeker_publications?${query}`, {
      headers: { apikey: key, ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}) }, cache: 'no-store', signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) throw new Error('Portfolio service unavailable')
    const rows: unknown = await response.json()
    row = record(Array.isArray(rows) ? rows[0] : undefined)
  }
  if (typeof row.id !== 'string' || !uuidPattern.test(row.id)) return undefined
  const profile = parseProfile(row.data)
  const [photo, resume] = await Promise.all([signedSeekerMedia('ascension-photos', profile.photo, photoToken),
    signedSeekerMedia('ascension-seeker-resumes', profile.resume ?? '', photoToken)])
  const byEssence = { education: profile.education, projects: profile.projects, experience: profile.experience,
    'technical-skills': profile.skills, achievements: profile.achievements, leadership: profile.leadership, vision: [] }
  const lines = (value?: string) => value?.split(/\r?\n/).map(line => line.trim()).filter(Boolean) ?? []
  const sections = Object.fromEntries(essences.map(({ id, section }) => {
    const data: PortfolioSectionData = {
      archiveTitle: section, intro: byEssence[id].length || (id === 'vision' && profile.aspirations) ? '' : 'No published entries in this archive yet.',
      entries: id === 'projects' ? [] : byEssence[id].map((title, index) => {
        const detail = id === 'education' || id === 'experience' || id === 'achievements' || id === 'leadership' ? profile.entryDetails?.[id]?.[index] : undefined
        return { title, context: [detail?.context, detail?.degree, detail?.specialization, detail?.role].filter(value => value && value !== title).join(' · '),
          dates: [detail?.dates, [detail?.startDate, detail?.endDate].filter(Boolean).join(' – ')].filter(Boolean).join(' · '), description: detail?.description,
          items: [...(detail?.grade ? [`Grade ${detail.grade}`] : []), ...lines(detail?.responsibilities), ...lines(detail?.impact)],
          verification: detail?.link ? { href: detail.link, label: id === 'achievements' ? 'Credential' : 'Related link' } : undefined }
      }),
      closing: id === 'vision' ? profile.aspirations : '',
      projects: id === 'projects' ? profile.projects.map((name, index) => {
        const detail = profile.entryDetails?.projects?.[index]
        return { id: `project-${index + 1}`, name, category: detail?.dates ?? '', overview: detail?.description ?? '',
          role: detail?.context, demo: detail?.link, source: detail?.source, featured: true,
          technology: detail?.technologies?.split(/[,;\n]/).map(value => value.trim()).filter(Boolean) ?? [],
          features: lines(detail?.features), contributions: lines(detail?.contributions) }
      }) : undefined,
    }
    return [id, data]
  })) as PortfolioContent['sections']
  const portfolio: PortfolioContent = { schemaVersion: 2, sections, owner: { id: row.id, username,
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : undefined, appearance: parseAvatar(row.appearance) }, profile: {
    displayName: profile.displayName || username, title: profile.headline, biography: profile.bio,
    tagline: [profile.currentRole, profile.organization, profile.location].filter(Boolean).join(' · '), availability: '', email: '', github: profile.github, linkedin: profile.linkedin,
    websites: profile.links, photo,
    resume: resume ? { href: resume, fileName: `${username}-resume.pdf` } : undefined,
  } }
  return { id: row.id, portfolio }
}
