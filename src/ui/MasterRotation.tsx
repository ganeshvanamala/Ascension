import { useEffect, useRef } from 'react'
import { journey } from '../state/journey'

const turnStep = Math.PI / 6
const stageProperties = ['--master-stage-x', '--master-stage-y', '--master-stage-width', '--master-stage-height'] as const

export function MasterRotation() {
  const stage = useRef<HTMLDivElement>(null)
  const drag = useRef<{ pointer: number; x: number } | null>(null)
  const rotate = (radians: number) => {
    const state = journey.getState()
    state.rotateMaster(state.sceneRun, radians)
  }
  const reset = () => {
    const state = journey.getState()
    state.resetMasterView(state.sceneRun)
  }

  useEffect(() => {
    const portrait = stage.current
    const surface = portrait?.closest<HTMLElement>('.entrance--summary')
    const scroll = portrait?.closest<HTMLElement>('.master-dashboard--live')
    if (!portrait || !surface || !scroll) return
    const stacked = window.matchMedia('(max-width: 900px)')
    function clear() {
      surface?.removeAttribute('data-master-stage')
      for (const property of stageProperties) surface?.style.removeProperty(property)
    }
    function measure() {
      if (!stacked.matches) { clear(); return }
      const area = portrait!.getBoundingClientRect()
      const host = surface!.getBoundingClientRect()
      const values = [area.left - host.left, area.top - host.top, area.width, area.height]
      values.forEach((value, index) => surface!.style.setProperty(stageProperties[index], `${value}px`))
      surface!.setAttribute('data-master-stage', '')
    }
    const size = new ResizeObserver(measure)
    size.observe(portrait)
    size.observe(scroll)
    stacked.addEventListener('change', measure)
    scroll.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    measure()
    return () => {
      size.disconnect()
      stacked.removeEventListener('change', measure)
      scroll.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      clear()
    }
  }, [])

  return <div className="dashboard-portrait master-rotation" ref={stage} tabIndex={0} role="group"
    aria-label="360-degree Master viewer. Drag or use the arrow keys to rotate."
    onPointerDown={(event) => {
      if (!event.isPrimary || event.button !== 0) return
      event.currentTarget.setPointerCapture(event.pointerId)
      drag.current = { pointer: event.pointerId, x: event.clientX }
    }}
    onPointerMove={(event) => {
      if (drag.current?.pointer !== event.pointerId) return
      const delta = event.clientX - drag.current.x
      drag.current.x = event.clientX
      rotate(delta * 0.016)
    }}
    onPointerUp={() => { drag.current = null }}
    onPointerCancel={() => { drag.current = null }}
    onLostPointerCapture={() => { drag.current = null }}
    onKeyDown={(event) => {
      if (event.target !== event.currentTarget) return
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault()
        rotate(event.key === 'ArrowLeft' ? -turnStep : turnStep)
      } else if (event.key === 'Home') { event.preventDefault(); reset() }
    }}>
    <div className="master-rotation-controls" onPointerDown={(event) => event.stopPropagation()}>
      <button type="button" aria-label="Rotate Master left" onClick={() => rotate(-turnStep)}>↶</button>
      <button type="button" onClick={reset}>Reset view</button>
      <button type="button" aria-label="Rotate Master right" onClick={() => rotate(turnStep)}>↷</button>
    </div>
  </div>
}
