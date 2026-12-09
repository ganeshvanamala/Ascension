import { Component, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { SeekerPreviewFigure } from '../../scenes/RealmVisitors'
import type { AvatarAppearance } from './accountData'

class AvatarFallback extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

export default function StudioAvatar({ avatar, fallback }: { avatar: AvatarAppearance; fallback: ReactNode }) {
  const [angle, setAngle] = useState(0)
  const drag = useRef<{ id: number; x: number; angle: number } | null>(null)
  const rotate = (degrees: number) => setAngle(((degrees + 180) % 360 + 360) % 360 - 180)
  return <div className="studio-avatar">
    <AvatarFallback fallback={fallback}>
      <div className="studio-avatar-stage" role="img" aria-label="Live avatar preview"
        onPointerDown={event => {
          if (event.button !== 0 || drag.current) return
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { id: event.pointerId, x: event.clientX, angle }
        }} onPointerMove={event => {
          const start = drag.current
          if (start?.id === event.pointerId) rotate(start.angle + (event.clientX - start.x) * 1.2)
        }} onLostPointerCapture={event => {
          if (drag.current?.id === event.pointerId) drag.current = null
        }}>
        <Canvas fallback={fallback} frameloop="demand" dpr={[1, 1.5]} style={{ touchAction: 'pan-y' }} camera={{ position: [0, 1.13, 4.4], fov: 32 }}
          onCreated={({ camera }) => camera.lookAt(0, 1.02, 0)}>
          <ambientLight intensity={1.15} />
          <directionalLight color="#ffd6a0" position={[2, 3, 3]} intensity={2.25} />
          <pointLight color="#91a9ff" position={[-2, 2, -1]} intensity={5} />
          <group rotation-y={angle * Math.PI / 180} position-y={-0.13}><SeekerPreviewFigure avatar={avatar} /></group>
        </Canvas>
      </div>
      <label className="studio-avatar-angle"><span>View angle</span><input type="range" min={-180} max={180} value={Math.round(angle)}
        onChange={event => setAngle(Number(event.currentTarget.value))} /><output>{Math.round(angle)}°</output></label>
      <div className="realm-actions"><button type="button" className="content-button" onClick={() => rotate(angle - 45)}>Rotate left</button>
        <button type="button" className="content-button" onClick={() => setAngle(0)} disabled={angle === 0}>Reset view</button>
        <button type="button" className="content-button" onClick={() => rotate(angle + 45)}>Rotate right</button></div>
    </AvatarFallback>
  </div>
}
