import type { PointerEvent } from 'react'

export function tiltPortfolioCard(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return
  const card = event.currentTarget
  if (card.closest('.portfolio-library--still')) return
  const area = card.getBoundingClientRect()
  const clamp = (value: number) => Math.max(-0.5, Math.min(0.5, value))
  const x = clamp((event.clientX - area.left) / area.width - 0.5)
  const y = clamp((event.clientY - area.top) / area.height - 0.5)
  card.style.setProperty('--card-x', `${(-y * 13).toFixed(2)}deg`)
  card.style.setProperty('--card-y', `${(x * 13).toFixed(2)}deg`)
}

export function resetPortfolioCard(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.removeProperty('--card-x')
  event.currentTarget.style.removeProperty('--card-y')
}
