export const essences = [
  { id: 'education', section: 'Education', name: 'Wisdom', color: '#318BFF', symbol: 'Book' },
  { id: 'projects', section: 'Projects', name: 'Creation', color: '#A855F7', symbol: 'Cube' },
  { id: 'experience', section: 'Experience', name: 'Experience', color: '#FFAA22', symbol: 'Hourglass' },
  { id: 'technical-skills', section: 'Skills', name: 'Knowledge', color: '#22C55E', symbol: 'Code brackets' },
  { id: 'achievements', section: 'Achievements', name: 'Triumph', color: '#EF4444', symbol: 'Trophy' },
  { id: 'leadership', section: 'Leadership', name: 'Influence', color: '#06B6D4', symbol: 'Crown' },
  { id: 'vision', section: 'Vision', name: 'Destiny', color: '#EC4899', symbol: 'Star' },
] as const

export type Essence = typeof essences[number]
export type EssenceId = Essence['id']

export function findEssence(id: string | null) {
  return essences.find((essence) => essence.id === id)
}
