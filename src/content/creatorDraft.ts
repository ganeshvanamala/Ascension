import { essences } from './essences'
import type { EssenceId } from './essences'
import type { PortfolioContent, PortfolioSectionData } from './portfolio'

export type DraftItem = {
  key: string
  kind: 'entry' | 'group' | 'project'
  visible: boolean
  content: Record<string, unknown>
}

export type DraftArchive = Omit<PortfolioSectionData, 'entries' | 'groups' | 'projects'> & { items: DraftItem[] }
export type CreatorDraft = {
  revision: number
  profile: PortfolioContent['profile']
  academicHighlight?: PortfolioContent['academicHighlight']
  archives: Record<EssenceId, DraftArchive>
}

export function makeDraft(portfolio: PortfolioContent): CreatorDraft {
  const archives = Object.fromEntries(essences.map(({ id }) => {
    const { entries, groups, projects, ...meta } = portfolio.sections[id]
    const items: DraftItem[] = [
      ...(entries ?? []).map((content, index) => ({ key: `entry-${index}`, kind: 'entry' as const, visible: true, content })),
      ...(groups ?? []).map((content, index) => ({ key: `group-${index}`, kind: 'group' as const, visible: true, content })),
      ...(projects ?? []).map(content => ({ key: content.id, kind: 'project' as const, visible: true, content })),
    ]
    return [id, { ...meta, items }]
  })) as CreatorDraft['archives']
  return { revision: 0, profile: portfolio.profile, academicHighlight: portfolio.academicHighlight, archives }
}

export function draftPublication(draft: CreatorDraft): unknown {
  const sections = Object.fromEntries(essences.map(({ id }) => {
    const { items, ...meta } = draft.archives[id]
    const list = (kind: DraftItem['kind']) => items.filter(item => item.kind === kind && item.visible).map(item => item.content)
    return [id, { ...meta, entries: list('entry'), groups: list('group'), projects: list('project') }]
  }))
  return { schemaVersion: 2, profile: draft.profile, academicHighlight: draft.academicHighlight, sections }
}
