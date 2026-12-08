import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Mesh } from 'three'
import { playerHeight, playerRadius } from '../world/collision'
import { useStore } from 'zustand'
import { openSolids, solids } from '../world/courtyard'
import { journey } from '../state/journey'
import { gateIsOpen } from '../state/persistence'
import type { Exploration } from '../world/exploration'

export function ColliderDebug({ exploration }: { exploration: Exploration }) {
  const gateOpen = useStore(journey, (state) => gateIsOpen(state.checkpoint))
  const avatar = useRef<Mesh>(null)
  useFrame(() => {
    const position = exploration.player.position
    avatar.current?.position.set(position.x, position.y + playerHeight / 2, position.z)
  })
  return <group>
    {(gateOpen ? openSolids : solids).map((solid) => <mesh key={solid.id} renderOrder={8} position={[solid.x, (solid.top + solid.bottom) / 2, solid.z]}
      rotation-y={solid.kind === 'box' ? solid.angle ?? 0 : 0}>
      {solid.kind === 'box' ? <boxGeometry args={[solid.width, solid.top - solid.bottom, solid.depth]} /> :
        <cylinderGeometry args={[solid.radius, solid.radius, solid.top - solid.bottom, 16]} />}
      <meshBasicMaterial color={solid.kind === 'box' && solid.walkable ? '#84ef9d' : '#63d2eb'} transparent opacity={0.31} wireframe depthWrite={false} />
    </mesh>)}
    <mesh ref={avatar} renderOrder={9}>
      <capsuleGeometry args={[playerRadius, playerHeight - playerRadius * 2, 5, 12]} />
      <meshBasicMaterial color="#ffc263" wireframe depthTest={false} />
    </mesh>
  </group>
}
