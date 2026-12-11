import { dataFrom, requireSupabase } from '../../lib/supabase'
import { httpsUrl, record, text, uuidPattern } from '../../services/documents'
import { detailedArchives, detailFields, detailGroups } from '../../../supabase/functions/_shared/studioFields'
import type { ArchiveDetail, DetailedArchive } from '../../../supabase/functions/_shared/studioFields'
export { detailedArchives, detailFields, detailGroups }
export type { ArchiveDetail, DetailedArchive }

export const profileLists = ['education','skills','projects','experience','achievements','leadership','links'] as const
export const profileLabels = {
  education: 'Education', skills: 'Skills', projects: 'Projects', experience: 'Experience',
  achievements: 'Achievements', leadership: 'Leadership', links: 'Portfolio links',
} as const
export type SeekerProfile = Record<typeof profileLists[number], string[]> & {
  displayName: string; headline: string; bio: string; organization: string; aspirations: string;
  currentRole?: string; location?: string;
  github: string; linkedin: string; photo: string;
  resume?: string;
  entryDetails?: Partial<Record<DetailedArchive, ArchiveDetail[]>>
}

export const avatarPresets = ['pilgrim','scribe','warden'] as const
export const avatarAccents = ['gold','silver','jade'] as const
export type AvatarAppearance = {
  name: string; robe: string; cloak: string; accent: typeof avatarAccents[number]; preset: typeof avatarPresets[number]
}
export const defaultAvatar: AvatarAppearance = { name: '', robe: '#443444', cloak: '#232838', accent: 'gold', preset: 'pilgrim' }
export const accentColors = { gold: '#d3a467', silver: '#b5c4d8', jade: '#5aa595' }

export type Settings = {
  online_enabled: boolean; entry_allowed: boolean; maintenance: boolean; registration_enabled: boolean;
  max_seekers: number; max_npcs: number; lease_seconds: number; announcement: string
}
export const defaultSettings: Settings = {
  online_enabled: false, entry_allowed: false, maintenance: false, registration_enabled: false, max_seekers: 8, max_npcs: 4, lease_seconds: 45, announcement: '',
}

export function parseSettings(value: unknown): Settings {
  const data = record(value)
  const numeric = (value: unknown, floor: number, ceiling: number, fallback: number) =>
    typeof value === 'number' && Number.isInteger(value) && value >= floor && value <= ceiling ? value : fallback
  return {
    online_enabled: data.online_enabled === true, entry_allowed: data.entry_allowed === true, maintenance: data.maintenance === true,
    registration_enabled: data.registration_enabled === true, announcement: text(data.announcement, 350),
    max_seekers: numeric(data.max_seekers, 2, 16, 8), max_npcs: numeric(data.max_npcs, 0, 8, 4),
    lease_seconds: numeric(data.lease_seconds, 30, 90, 45),
  }
}

export function parseProfile(value: unknown): SeekerProfile {
  const data = record(value)
  const details = record(data.entryDetails)
  const list = (key: typeof profileLists[number]) => {
    const values = data[key]
    return Array.isArray(values) ? values.slice(0, 16).flatMap(item => typeof item === 'string'
      ? key === 'links' ? httpsUrl(item) ?? [] : [text(item, 300)] : []) : []
  }
  return {
    displayName: text(data.displayName, 160), headline: text(data.headline, 160), bio: text(data.bio, 2400),
    organization: text(data.organization, 160), aspirations: text(data.aspirations, 2400),
    ...(typeof data.currentRole === 'string' ? { currentRole: text(data.currentRole, 160) } : {}),
    ...(typeof data.location === 'string' ? { location: text(data.location, 160) } : {}),
    github: httpsUrl(data.github) ?? '', linkedin: httpsUrl(data.linkedin) ?? '', photo: text(data.photo, 160), resume: text(data.resume, 160),
    education: list('education'), skills: list('skills'), projects: list('projects'),
    experience: list('experience'), achievements: list('achievements'), leadership: list('leadership'), links: list('links'),
    entryDetails: Object.fromEntries(detailedArchives.flatMap(key => {
      const items = details[key]
      if (!Array.isArray(items)) return []
      return [[key, items.slice(0, 16).map(value => {
        const detail = record(value)
        return Object.fromEntries(detailGroups[key].flatMap(field => {
          const value = field === 'link' || field === 'source' ? httpsUrl(detail[field]) : text(detail[field], detailFields[field][1])
          return value ? [[field, value]] : []
        }))
      })]]
    })),
  }
}

export function parseAvatar(value: unknown): AvatarAppearance {
  const data = record(value)
  const color = (field: unknown, fallback: string) => typeof field === 'string' && /^#[0-9a-f]{6}$/i.test(field) ? field : fallback
  return {
    name: text(data.name, 60), robe: color(data.robe, defaultAvatar.robe), cloak: color(data.cloak, defaultAvatar.cloak),
    accent: avatarAccents.find(accent => accent === data.accent) ?? defaultAvatar.accent,
    preset: avatarPresets.find(preset => preset === data.preset) ?? defaultAvatar.preset,
  }
}

export type Account = {
  id: string; role: 'admin' | 'seeker'; verified: boolean; suspended: boolean; username: string;
  profile: SeekerProfile; visibility: 'private' | 'public' | 'friends' | 'hidden'; avatar: AvatarAppearance; deletionRequested: boolean;
}

export function parseAccount(value: unknown): Account | null {
  const data = record(value)
  if (typeof data.id !== 'string' || !uuidPattern.test(data.id) || (data.role !== 'admin' && data.role !== 'seeker')) return null
  return {
    id: data.id, role: data.role, verified: data.verified === true, suspended: data.status === 'suspended',
    username: text(data.username, 30), profile: parseProfile(data.profile), avatar: parseAvatar(data.avatar),
    visibility: data.visibility === 'public' || data.visibility === 'friends' || data.visibility === 'hidden' ? data.visibility : 'private',
    deletionRequested: data.deletion_requested === true,
  }
}

export async function getAccount() {
  return parseAccount(await dataFrom(requireSupabase().rpc('my_account')))
}

export async function getSettings() {
  return parseSettings(await dataFrom(requireSupabase().rpc('realm_settings')))
}
