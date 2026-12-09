import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, Group, Mesh, PointLight } from 'three'
import { useStore } from 'zustand'
import type { createPalaceMaterials } from '../materials/palaceMaterials'
import { buildDoorLeaf, buildVestibule, sigil } from '../models/architecture'
import { GeometryBatch } from '../models/geometryBatch'
import { journey } from '../state/journey'
import { gateIsOpen } from '../state/persistence'
import { gateHinge, gateZ } from '../world/courtyard'
import type { Exploration } from '../world/exploration'

type Palette = ReturnType<typeof createPalaceMaterials>['materials']

export function PalaceGate({ palette, exploration, playing, reduced }: {
  palette: Palette; exploration: Exploration; playing: boolean; reduced: boolean
}) {
  const checkpoint = useStore(journey, (state) => state.checkpoint)
  const hinge = useRef<(Group | null)[]>([])
  const sealRef = useRef<Group>(null)
  const blessingLight = useRef<PointLight>(null)
  const innerLight = useRef<PointLight>(null)
  const dust = useRef<Group>(null)
  const art = useMemo(() => {
    const leaves = [-1, 1].map((side) => {
      const batch = new GeometryBatch()
      buildDoorLeaf(batch, side)
      return batch.build(palette)
    })
    const seal = new GeometryBatch()
    seal.box('glow', [0, 7.06, gateZ + 0.68], [0.036, 8.75, 0.035])
    sigil(seal, 0, 7.75, gateZ + 0.72, 1.58, true)
    const vestibule = new GeometryBatch()
    buildVestibule(vestibule)
    for (const [index, leaf] of leaves.entries()) {
      const details = new GeometryBatch()
      for (const altitude of [4.48, 6.27, 9.83]) sigil(details, (index === 0 ? -1 : 1) * 1.65, altitude, gateZ + 0.69, 0.27)
      const detailMesh = details.build(palette)
      detailMesh.name = 'gate-inscriptions'
      leaf.add(detailMesh)
    }
    return { leaves, seal: seal.build(palette), vestibule: vestibule.build(palette) }
  }, [palette])
  const particles = useMemo(() => new BufferAttribute(new Float32Array(Array.from({ length: 21 }, (_, index) => [
    Math.sin(index * 14.38) * 2.68, 2.77 + (index % 11) * 0.69, gateZ + 0.31 + Math.cos(index * 4.12) * 0.57,
  ]).flat()), 3), [])
  useEffect(() => () => {
    for (const group of [art.seal, art.vestibule, ...art.leaves]) group.traverse((object) => {
      if (object instanceof Mesh) object.geometry.dispose()
    })
  }, [art])

  useFrame(() => {
    const { sequence, sequenceProgress } = exploration.state
    const opened = playing && gateIsOpen(checkpoint)
    const motion = playing && sequence === 'door' ? sequenceProgress : 0
    const amount = opened ? 1 : motion * motion * (3 - 2 * motion)
    for (const [index, leaf] of hinge.current.entries()) {
      if (leaf) leaf.rotation.y = (index === 0 ? 1 : -1) * amount * Math.PI / 2
    }
    if (sealRef.current) sealRef.current.visible = amount < 0.054
    if (innerLight.current) innerLight.current.intensity = amount * 76
    const unlocked = playing && checkpoint !== 'new' && checkpoint !== 'courtyard'
    const pulse = sequence === 'blessing' ? Math.max(0, 1 - Math.abs(sequenceProgress - 0.83) / 0.18) : 0
    if (blessingLight.current) blessingLight.current.intensity = (unlocked ? 26 : 0) + (reduced ? 0 : pulse * 114)
    if (dust.current) {
      dust.current.visible = !reduced && motion > 0.05 && motion < 0.98
      dust.current.position.set(Math.sin(motion * 5) * 0.39, motion * 0.95, motion * 1.6)
    }
    for (const leaf of art.leaves) {
      const inscriptions = leaf.getObjectByName('gate-inscriptions')
      if (inscriptions) inscriptions.visible = playing
    }
  })

  return <>
    {art.leaves.map((leaf, index) => {
      const side = index === 0 ? -1 : 1
      return <group key={side} ref={(node) => { hinge.current[index] = node }} name={`palace-door-${side}`} position={[side * gateHinge.x, 0, gateHinge.z]}>
        <primitive object={leaf} position={[-side * gateHinge.x, 0, -gateHinge.z]} dispose={null} />
      </group>
    })}
    <group ref={sealRef}><primitive object={art.seal} dispose={null} /></group>
    {playing && <primitive object={art.vestibule} dispose={null} />}
    <pointLight ref={blessingLight} position={[0, 7.78, -10.67]} args={['#ffca70', 0, 8.4, 2]} />
    <pointLight ref={innerLight} position={[0.66, 5.65, -15.6]} args={['#ffca80', 0, 11, 2]} />
    <group ref={dust} visible={false}><points>
      <bufferGeometry><primitive attach="attributes-position" object={particles} /></bufferGeometry>
      <pointsMaterial color="#ffd18a" size={0.046} transparent opacity={0.72} depthWrite={false} />
    </points></group>
  </>
}
