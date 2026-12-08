import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import type { WorldInput } from '../world/input'

const pointerSensitivity = 0.0041

export function WorldControls({ input, onInteract }: { input: WorldInput; onInteract: () => void }) {
  const [running, setRunning] = useState(false)
  const [showTouch, setShowTouch] = useState(() => matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0)
  const [showButtons, setShowButtons] = useState(false)
  const orbit = useRef<{ id: number; x: number; y: number } | null>(null)
  const stick = useRef<number | null>(null)
  const thumb = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const media = matchMedia('(any-pointer: coarse)')
    const updateTouch = () => setShowTouch(media.matches || navigator.maxTouchPoints > 0)
    const reset = () => {
      input.reset()
      orbit.current = null
      stick.current = null
      thumb.current?.removeAttribute('style')
      setRunning(false)
    }
    const down = (event: KeyboardEvent) => {
      if (event.code === 'KeyE' && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey &&
          !(event.target instanceof Element && event.target.closest('select, input, textarea, [contenteditable]'))) {
        event.preventDefault()
        onInteract()
        return
      }
      if (event.altKey || event.ctrlKey || event.metaKey ||
          (event.target instanceof Element && event.target.closest('a, button, input, select, textarea, [contenteditable]'))) return
      if (input.key(event.code, true)) event.preventDefault()
    }
    const up = (event: KeyboardEvent) => { input.key(event.code, false) }
    const focusIn = (event: FocusEvent) => {
      if (event.target instanceof Element && event.target.closest('a, button, input, select, textarea')) reset()
    }
    const visibility = () => { if (document.hidden) reset() }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', reset)
    document.addEventListener('focusin', focusIn)
    document.addEventListener('visibilitychange', visibility)
    media.addEventListener('change', updateTouch)
    return () => {
      input.reset()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', reset)
      document.removeEventListener('focusin', focusIn)
      document.removeEventListener('visibilitychange', visibility)
      media.removeEventListener('change', updateTouch)
    }
  }, [input, onInteract])

  function releaseOrbit(event: PointerEvent<HTMLDivElement>) {
    if (orbit.current?.id === event.pointerId) orbit.current = null
  }

  function moveStick(event: PointerEvent<HTMLDivElement>) {
    if (stick.current !== event.pointerId) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left - rect.width / 2) / (rect.width * 0.32)
    const y = (event.clientY - rect.top - rect.height / 2) / (rect.height * 0.32)
    const length = Math.hypot(x, y)
    const factor = length > 0.12 ? Math.min(1, (length - 0.12) / 0.88) / length : 0
    input.stick(x * factor, -y * factor)
    if (thumb.current) thumb.current.style.transform = `translate(${x * factor * 68}%, ${y * factor * 68}%)`
  }

  function releaseStick(event: PointerEvent<HTMLDivElement>) {
    if (stick.current !== event.pointerId) return
    input.stick(0, 0)
    stick.current = null
    thumb.current?.removeAttribute('style')
  }

  return (
    <>
      <div className="orbit-surface" data-world-orbit aria-hidden="true"
        onPointerDown={(event) => {
          if (event.button !== 0 || orbit.current !== null) return
          if (event.pointerType === 'touch') setShowTouch(true)
          event.currentTarget.setPointerCapture(event.pointerId)
          orbit.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
        }}
        onPointerMove={(event) => {
          const pointer = orbit.current
          if (!pointer || pointer.id !== event.pointerId) return
          input.look((pointer.x - event.clientX) * pointerSensitivity, (event.clientY - pointer.y) * pointerSensitivity)
          pointer.x = event.clientX
          pointer.y = event.clientY
        }}
        onPointerUp={releaseOrbit} onPointerCancel={releaseOrbit} onLostPointerCapture={releaseOrbit} />
      {showTouch && (
        <div className="touch-controls">
          <div className="touch-left">
            <button type="button" className="touch-button" aria-expanded={showButtons} onClick={() => setShowButtons(!showButtons)}>{showButtons ? 'Joystick' : 'Direction buttons'}</button>
            {showButtons ? <div className="direction-buttons" role="group" aria-label="Movement direction">
              {([
                ['ArrowUp', '↑', 'Move forward'], ['ArrowLeft', '←', 'Move left'],
                ['ArrowDown', '↓', 'Move backward'], ['ArrowRight', '→', 'Move right'],
              ] as const).map(([code, glyph, label]) => (
                <button type="button" className="touch-button" key={code} aria-label={label}
                  onPointerDown={(event) => {
                    event.preventDefault()
                    event.currentTarget.setPointerCapture(event.pointerId)
                    input.key(code, true)
                  }}
                  onPointerUp={() => input.key(code, false)} onLostPointerCapture={() => input.key(code, false)}
                  onKeyDown={(event) => { if (event.key === ' ' || event.key === 'Enter') input.key(code, true) }}
                  onKeyUp={() => input.key(code, false)} onBlur={() => input.key(code, false)}>{glyph}</button>
              ))}
            </div> : <div className="joystick" data-world-joystick aria-hidden="true" onPointerDown={(event) => {
              if (stick.current !== null) return
              event.currentTarget.setPointerCapture(event.pointerId)
              stick.current = event.pointerId
              moveStick(event)
            }} onPointerMove={moveStick} onPointerUp={releaseStick} onPointerCancel={releaseStick} onLostPointerCapture={releaseStick}>
              <span ref={thumb} className="joystick-thumb" />
            </div>}
          </div>
          <div className="touch-right">
            {showButtons && <div className="camera-buttons" role="group" aria-label="Camera direction">
              {([['Turn left', '↶', 0.23, 0], ['Turn right', '↷', -0.23, 0], ['Look up', '↑', 0, -0.12], ['Look down', '↓', 0, 0.12]] as const).map(([label, glyph, x, y]) => (
                <button type="button" className="touch-button" key={label} aria-label={label} onClick={() => input.look(x, y)}>{glyph}</button>
              ))}
            </div>}
            <button type="button" className="touch-button touch-run" aria-pressed={running} onPointerDown={(event) => event.preventDefault()} onClick={() => {
              input.sprint(!running)
              setRunning(!running)
            }}>Run</button>
          </div>
        </div>
      )}
    </>
  )
}
