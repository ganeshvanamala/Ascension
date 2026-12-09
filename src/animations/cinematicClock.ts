const largestFrameStep = 240

export function createCinematicClock() {
  let progress = 0
  let previous: number | null = null
  return {
    reset() {
      progress = 0
      previous = null
    },
    pause() {
      previous = null
    },
    frame(now: number, duration: number) {
      const elapsed = previous === null ? 0 : Math.max(0, Math.min(largestFrameStep, now - previous))
      previous = now
      progress = Math.min(1, progress + elapsed / duration)
      return progress
    },
  }
}
