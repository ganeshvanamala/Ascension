export const detailedArchives = ['education', 'projects', 'experience', 'achievements', 'leadership'] as const
export type DetailedArchive = typeof detailedArchives[number]

// Keep these limits in sync with the Seeker draft migration.
export const detailFields = {
  context: ['Organization or role', 160], dates: ['Date or duration', 160], description: ['Description', 1000],
  link: ['Related HTTPS link', 2048], source: ['GitHub URL', 2048], role: ['Role or position', 160],
  degree: ['Degree', 160], specialization: ['Specialization', 160], grade: ['CGPA or grade', 160],
  startDate: ['Start date', 160], endDate: ['End date', 160], technologies: ['Technologies', 1000],
  features: ['Features', 1000], contributions: ['Individual contributions', 1000],
  responsibilities: ['Responsibilities', 1000], impact: ['Impact or accomplishments', 1000],
} as const
export type DetailField = keyof typeof detailFields
export type ArchiveDetail = Partial<Record<DetailField, string>>
export const detailGroups: Record<DetailedArchive, readonly DetailField[]> = {
  education: ['context', 'degree', 'specialization', 'startDate', 'endDate', 'dates', 'grade', 'description', 'link'],
  projects: ['context', 'dates', 'description', 'technologies', 'features', 'contributions', 'source', 'link'],
  experience: ['context', 'role', 'startDate', 'endDate', 'dates', 'responsibilities', 'impact', 'description', 'link'],
  achievements: ['context', 'dates', 'description', 'link'],
  leadership: ['context', 'role', 'startDate', 'endDate', 'dates', 'responsibilities', 'impact', 'description', 'link'],
}
