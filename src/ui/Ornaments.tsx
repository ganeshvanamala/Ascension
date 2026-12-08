import type { CSSProperties } from 'react'
import { makeRandom } from '../utils/random'

const random = makeRandom(820)
const rays = Array.from({ length: 48 }, (_, i) => ({
  '--angle': `${i * 360 / 48 + random() * 7}deg`,
  '--length': `${(0.21 + random() * 0.79) * 29}vmax`,
  '--gap': `${3.5 + random() * 19}vmax`,
  '--weight': `${0.6 + random() * 1.8}px`,
  '--brightness': 0.18 + random() * 0.67,
}) as CSSProperties)

export function Crest({ className = '' }: { className?: string }) {
  return <span className={`crest ${className}`} aria-hidden="true"><i /><b /></span>
}

export function EngravedFrame() {
  return <div className="engraved-frame" aria-hidden="true"><i /><i /><i /><i /></div>
}

export function EntranceEffects() {
  return (
    <div className="entrance-effects" aria-hidden="true">
      <div className="entrance-rays">{rays.map((style, index) => <i key={index} style={style} />)}</div>
      <div className="entrance-flash" />
      <div className="entrance-dissolve" />
    </div>
  )
}
