export const entranceDuration = 2450
export const reducedEntranceDuration = 380
export const cameraCut = 0.72

function smooth(start: number, end: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

export function entranceFrame(progress: number, reduced: boolean) {
  if (reduced) {
    return { caption: 1 - smooth(0, 0.46, progress), streaks: 0, flash: 0, dissolve: 0.91 * Math.sin(progress * Math.PI), push: 0, arrival: progress >= 0.5 }
  }
  return {
    caption: 1 - smooth(0.02, 0.36, progress),
    streaks: smooth(0.13, 0.58, progress) * (1 - smooth(0.67, 0.83, progress)),
    flash: smooth(0.53, cameraCut, progress) * (1 - smooth(cameraCut, 0.96, progress)),
    dissolve: 0,
    push: Math.min(progress / cameraCut, 1) ** 2.35,
    arrival: progress >= cameraCut,
  }
}
