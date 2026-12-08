import { easeBetween } from './awakening.ts'

export const ascensionDuration = 13600
export const reducedAscensionDuration = 1650
export const altarChargeDuration = 3200

export function ascensionFrame(progress: number, reduced: boolean) {
  if (reduced) return { lift: 0, armor: Number(progress >= 0.48), gather: 0, halo: 0.28, reveal: easeBetween(0.42, 0.76, progress) }
  return {
    lift: 1.52 * easeBetween(0.20, 0.49, progress) * (1 - easeBetween(0.63, 0.87, progress)),
    armor: easeBetween(0.38, 0.73, progress),
    gather: easeBetween(0.025, 0.25, progress) * (1 - easeBetween(0.62, 0.86, progress)),
    halo: easeBetween(0.19, 0.57, progress),
    reveal: easeBetween(0.64, 0.87, progress),
  }
}
