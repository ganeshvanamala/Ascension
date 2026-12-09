export const entranceDuration = 2450
export const reducedEntranceDuration = 380
export const cameraCut = 0.72

function smooth(start: number, end: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

export function entranceFrame(progress: number, reduced: boolean, resuming = false) {
  if (reduced) {
    const dissolve = resuming ? smooth(0.04, 0.5, progress) : 0.91 * Math.sin(progress * Math.PI)
    return { caption: 1 - smooth(0, 0.46, progress), streaks: 0, flash: 0, dissolve, push: 0, arrival: progress >= 0.5 }
  }
  return {
    caption: 1 - smooth(0.02, 0.36, progress),
    streaks: smooth(0.13, 0.58, progress) * (1 - smooth(0.67, 0.83, progress)),
    flash: resuming ? 0 : smooth(0.53, cameraCut, progress) * (1 - smooth(cameraCut, 0.96, progress)),
    dissolve: resuming ? smooth(0.53, cameraCut, progress) : 0,
    push: Math.min(progress / cameraCut, 1) ** 2.35,
    arrival: progress >= cameraCut,
  }
}
