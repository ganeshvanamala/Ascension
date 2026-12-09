import { useEffect, useRef, useState } from 'react'
import { guardianLines, masteredGuardianLines } from '../content/guardian'
import { usePortfolio } from '../content/publishedPortfolio'

export function GuardianDialogue({ reduced, onClose, mastered = false }: { reduced: boolean; onClose: (completed: boolean) => void; mastered?: boolean }) {
  const panel = useRef<HTMLDialogElement>(null)
  const action = useRef<HTMLButtonElement>(null)
  const [line, setLine] = useState(0)
  const [length, setLength] = useState(0)
  const name = usePortfolio().profile.displayName
  const lines = mastered ? masteredGuardianLines : guardianLines.map((line, index) => index === 2
    ? `Beyond these gates stand seven sacred pillars. Each holds a fragment of ${name}’s journey.` : line)
  const text = lines[line]
  const fullyRevealed = reduced || length >= text.length

  useEffect(() => {
    const dialog = panel.current
    if (!dialog) return
    dialog.showModal()
    action.current?.focus({ preventScroll: true })
    return () => { if (dialog.open) dialog.close() }
  }, [])

  useEffect(() => {
    if (fullyRevealed) return
    const timer = window.setTimeout(() => setLength((count) => count + 2), 30)
    return () => window.clearTimeout(timer)
  }, [line, length, fullyRevealed])

  function proceed() {
    if (!fullyRevealed) setLength(text.length)
    else if (line === lines.length - 1) onClose(true)
    else {
      setLength(0)
      setLine(line + 1)
    }
  }

  return <dialog ref={panel} className="guardian-dialogue" aria-labelledby="guardian-speaker" aria-describedby="guardian-subtitle"
    onCancel={(event) => { event.preventDefault(); onClose(false) }}
    onKeyDown={(event) => {
      if (event.code !== 'KeyE' || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      proceed()
    }}>
    <p id="guardian-speaker" className="eyebrow">THE ANCIENT GUARDIAN</p>
    <p className="guardian-line" aria-hidden="true">{fullyRevealed ? text : text.slice(0, length)}</p>
    <p id="guardian-subtitle" className="world-sr-only" aria-live="polite">{text}</p>
    <div className="guardian-actions">
      <button ref={action} type="button" className="touch-button" onClick={proceed}>
        {!fullyRevealed ? 'Reveal text' : line === lines.length - 1 ? 'Finish Dialogue' : 'Continue'}
      </button>
      <button type="button" className="touch-button" onClick={() => onClose(true)}>Skip Dialogue</button>
    </div>
  </dialog>
}
