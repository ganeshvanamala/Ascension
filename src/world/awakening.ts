import type { EssenceId } from '../content/essences.ts'

export const awakeningRegions = {
  education: { region: 'hood', target: [0, 1.87, 0.04], subtitle: 'Knowledge is the foundation of mastery.' },
  projects: { region: 'torso', target: [0, 1.43, -0.17], subtitle: 'Ideas become reality.' },
  experience: { region: 'right-arm', target: [0.36, 1.12, -0.04], subtitle: 'Every journey leaves its mark.' },
  'technical-skills': { region: 'left-arm', target: [-0.36, 1.12, -0.04], subtitle: 'Potential becomes capability.' },
  achievements: { region: 'waist', target: [0, 1.02, -0.16], subtitle: 'Dedication gives rise to achievement.' },
  leadership: { region: 'legs', target: [0.06, 0.48, -0.04], subtitle: 'True leadership empowers others.' },
  vision: { region: 'cloak', target: [0, 1.12, 0.43], subtitle: 'The future belongs to those who create it.' },
} as const satisfies Record<EssenceId, { region: string; target: readonly [number, number, number]; subtitle: string }>

export const awakeningCue = 0.66
export const claimDuration = 5100
export const reducedClaimDuration = 750

export function easeBetween(from: number, to: number, progress: number) {
  const t = Math.max(0, Math.min(1, (progress - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
