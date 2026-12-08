import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { portfolioProvider } from '../content/portfolio'
import type { Essence } from '../content/essences'
import { Crest } from './Ornaments'
import { PortfolioSection } from './PortfolioSection'

export function SacredArchive({ essence, claimed, reduced, dissolving, onClose, onClaim }: {
  essence: Essence; claimed: boolean; reduced: boolean; dissolving: boolean; onClose: () => void; onClaim: () => void
}) {
  const panel = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const section = portfolioProvider.getPortfolio().sections[essence.id]
  useEffect(() => {
    const dialog = panel.current
    if (!dialog) return
    dialog.showModal()
    title.current?.focus({ preventScroll: true })
    return () => { if (dialog.open) dialog.close() }
  }, [])
  useEffect(() => {
    if (!dissolving) return
    const close = () => {
      panel.current?.close()
      document.querySelector<HTMLButtonElement>('.chamber-skip')?.focus({ preventScroll: true })
    }
    if (reduced) { close(); return }
    const timer = window.setTimeout(close, 270)
    return () => window.clearTimeout(timer)
  }, [dissolving, reduced])

  return <dialog ref={panel} className={`sacred-archive${dissolving ? ' sacred-archive--dissolving' : ''}`}
    aria-labelledby="archive-title" aria-describedby="archive-essence"
    style={{ '--archive-accent': essence.color } as CSSProperties}
    onCancel={(event) => { event.preventDefault(); if (!dissolving) onClose() }}>
    <div className="archive-art" aria-hidden="true">
      <span className="archive-seal"><Crest /></span>
    </div>
    <header className="archive-heading">
      <div>
        <p className="eyebrow" id="archive-essence">{essence.section} · {essence.name}</p>
        <h2 id="archive-title" tabIndex={-1} ref={title}>{section.archiveTitle}</h2>
      </div>
    </header>
    <div className="archive-scroll" tabIndex={0} role="region" aria-label={`${essence.section} archive content`}>
      <PortfolioSection section={section} />
    </div>
    <footer className="archive-actions">
      <button type="button" className="content-button" onClick={onClose} disabled={dissolving}>Close Archive</button>
      {claimed ? <p className="archive-acquired">◆ Essence Acquired</p> :
        <button type="button" className="content-button content-button--primary" onClick={onClaim} disabled={dissolving}>Claim Essence</button>}
    </footer>
  </dialog>
}
