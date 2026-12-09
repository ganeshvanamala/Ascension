import type { SeekerProfile } from './accountData.ts'
import { detailedArchives } from '../../../supabase/functions/_shared/studioFields.ts'
import type { ArchiveDetail } from '../../../supabase/functions/_shared/studioFields.ts'

export const resumeScalars = ['displayName','headline','bio','organization','currentRole','location','aspirations','github','linkedin'] as const
export const resumeLists = ['education','projects','experience','skills','achievements','leadership','links'] as const
export type ResumeField = typeof resumeScalars[number] | typeof resumeLists[number]

const identity = (value: string) => value.normalize('NFKC').trim().toLocaleLowerCase('en').replace(/\s+/g, ' ')

export function importResume(current: SeekerProfile, proposed: SeekerProfile, selected: readonly ResumeField[], replace: boolean): SeekerProfile {
  const merged = { ...current, entryDetails: { ...current.entryDetails } }
  for (const key of resumeScalars) {
    const value = proposed[key]?.trim()
    if (selected.includes(key) && value && (replace || !current[key]?.trim())) Object.assign(merged, { [key]: value })
  }
  for (const key of resumeLists) {
    if (!selected.includes(key)) continue
    const list = [...current[key]]
    const archive = detailedArchives.find(item => item === key)
    const details = archive ? list.map((_, i) => current.entryDetails?.[archive]?.[i] ?? {}) : []
    proposed[key].forEach((label, i) => {
      const title = label.trim()
      if (!title) return
      const incoming = archive ? proposed.entryDetails?.[archive]?.[i] ?? {} : {}
      const same = list.findIndex((item, row) => {
        if (identity(item) !== identity(title)) return false
        const old = details[row]
        // Separate roles or degrees at one organization while still matching older title-only records.
        return (['context','role','degree','startDate'] as const).every(field => !old?.[field] || !incoming[field] || identity(old[field]) === identity(incoming[field]))
      })
      if (same < 0 && list.length < 16) {
        list.push(title)
        if (archive) details.push(incoming)
      } else if (same >= 0 && archive) {
        const old = details[same]
        const accepted: ArchiveDetail = Object.fromEntries(Object.entries(incoming).filter(([field, value]) => value.trim() && (replace || !old[field as keyof ArchiveDetail]?.trim())))
        details[same] = { ...old, ...accepted }
      }
    })
    merged[key] = list
    if (archive) merged.entryDetails[archive] = details
  }
  return merged
}

type TextFragment = { str: string; transform: readonly number[]; width: number }

export function resumePageText(fragments: readonly TextFragment[], pageWidth: number) {
  const rows: TextFragment[][] = []
  for (const item of [...fragments].filter(item => item.str.trim()).sort((a,b) => b.transform[5] - a.transform[5])) {
    const row = rows.at(-1)
    if (row && Math.abs(row[0].transform[5] - item.transform[5]) <= 3) row.push(item)
    else rows.push([item])
  }
  const center = pageWidth / 2
  const line = (row: TextFragment[]) => [...row].sort((a,b) => a.transform[4] - b.transform[4]).map(item => item.str.trim()).join(' ')
  const side = (item: TextFragment) => item.transform[4] >= center + 6 ? 'right' : item.transform[4] + item.width < center - 6 ? 'left' : 'span'
  const split = rows.filter(row => row.some(item => side(item) === 'left') && row.some(item => side(item) === 'right') && row.every(item => side(item) !== 'span'))
  if (split.length < 3 || split.length / Math.max(1, rows.length) < 0.2) return rows.map(line).join('\n')
  const output: string[] = [], left: string[] = [], right: string[] = []
  const flush = () => { output.push(...left.splice(0), ...right.splice(0)) }
  for (const row of rows) {
    if (row.some(item => side(item) === 'span')) { flush(); output.push(line(row)); continue }
    const l = line(row.filter(item => side(item) === 'left')), r = line(row.filter(item => side(item) === 'right'))
    if (l) left.push(l)
    if (r) right.push(r)
  }
  flush()
  return output.join('\n')
}
