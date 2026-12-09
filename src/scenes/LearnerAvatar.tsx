import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Group, Mesh } from 'three'
import { buildLearner } from '../models/learner'
import { awakeningMaterial } from '../models/awakeningMaterial'
import { buildMasterArmor } from '../models/masterArmor'
import { createClothWeave } from '../materials/palaceMaterials'
import type { createPalaceMaterials } from '../materials/palaceMaterials'
import { lightVeilFragment, lightVeilVertex } from '../shaders/atmosphere'
import { groundAt } from '../world/collision'
import { damp, sprintSpeed, walkSpeed } from '../world/playerMotor'
import type { Exploration } from '../world/exploration'
import { journey } from '../state/journey'
import { easeBetween } from '../world/awakening'
import type { EssenceId } from '../content/essences'
import { ascensionFrame } from '../world/ascension'
import { localPose } from '../features/multiplayer/realmWorld'

export function LearnerAvatar({ exploration, reduced, still, playing, palette }: {
  exploration: Exploration; reduced: boolean; still: boolean; playing: boolean; palette: ReturnType<typeof createPalaceMaterials>['materials']
}) {
  const root = useRef<Group>(null)
  const chest = useRef<Group>(null)
  const contact = useRef<Mesh>(null)
  const crown = useRef<Group>(null)
  const legs = useRef<(Group | null)[]>([])
  const shins = useRef<(Group | null)[]>([])
  const arms = useRef<(Group | null)[]>([])
  const elbows = useRef<(Group | null)[]>([])
  const gait = useRef({ phase: 0, distance: 0, blend: 0, run: 0 })
  const art = useMemo(() => {
    const form = buildLearner()
    const weave = createClothWeave()
    const hoodFinish = awakeningMaterial('education', weave)
    const torsoFinish = awakeningMaterial('projects', weave)
    const armFinishes = [awakeningMaterial('technical-skills', weave), awakeningMaterial('experience', weave)]
    const legFinish = awakeningMaterial('leadership', weave)
    const cloakFinish = awakeningMaterial('vision', weave)
    const finishes = [hoodFinish, torsoFinish, ...armFinishes, legFinish, cloakFinish]
    const marks = [
      ['education', hoodFinish.mark], ['projects', torsoFinish.mark], ['achievements', torsoFinish.waist!],
      ['technical-skills', armFinishes[0].mark], ['experience', armFinishes[1].mark], ['leadership', legFinish.mark], ['vision', cloakFinish.mark],
    ] as const
    const original = Float32Array.from(form.cloak.attributes.position.array)
    return { form, weave, hoodFinish, torsoFinish, armFinishes, legFinish, cloakFinish, finishes, marks, original }
  }, [])
  const armor = useMemo(() => buildMasterArmor(palette), [palette])
  useEffect(() => armor.dispose, [armor])
  const uniforms = useMemo(() => ({ color: { value: new Color('#090810') }, strength: { value: 0.7 } }), [])
  useEffect(() => () => {
    const { hood, ...parts } = art.form
    hood.cloth.dispose()
    hood.piping.dispose()
    for (const resource of Object.values(parts)) resource.dispose()
    art.weave.dispose()
    for (const { material } of art.finishes) material.dispose()
  }, [art])

  useFrame(({ clock }, delta) => {
    const avatar = root.current
    if (!avatar) return
    avatar.visible = !playing || !localPose.visible
    const { pose } = exploration.player
    const { claimedOrbIds, activeEssence, sequence, awakening, ascended, summaryOpen, masterTurn } = journey.getState()
    const ascending = playing && sequence === 'ascension'
    const frame = ascensionFrame(ascending ? exploration.state.sequenceProgress : 1, reduced)
    const master = playing && ascended ? frame.armor : 0
    armor.reveal(master)
    for (const finish of art.finishes) finish.master.value = master
    if (crown.current) {
      crown.current.visible = master > 0.18
      crown.current.scale.setScalar(0.62 + master * 0.38)
      crown.current.rotation.z = ascending && !reduced ? clock.elapsedTime * 0.19 : 0
    }
    function intensity(id: EssenceId) {
      if (!playing || !claimedOrbIds.includes(id)) return 0
      if (sequence === 'essence-claim' && activeEssence === id) {
        if (reduced) return awakening === id ? 1 : 0
        return easeBetween(0.55, 0.76, exploration.state.sequenceProgress)
      }
      return 1
    }
    for (const [id, mark] of art.marks) {
      mark.power.value = intensity(id) * 1.65
      mark.sweep.value = !reduced && playing && sequence === 'essence-claim' && activeEssence === id
        ? 1.18 * easeBetween(0.52, 0.85, exploration.state.sequenceProgress) : 1.18
    }
    avatar.position.set(pose.x, pose.y + (ascending ? frame.lift : 0), pose.z)
    avatar.rotation.y = pose.yaw + (summaryOpen ? masterTurn : 0)
    contact.current?.position.set(pose.x, groundAt(pose.x, pose.z, pose.y + 0.25) + 0.024, pose.z)
    const motion = gait.current
    const dt = Math.min(delta, 0.1)
    motion.run = damp(motion.run, Math.max(0, Math.min(1, (pose.speed - walkSpeed) / (sprintSpeed - walkSpeed))), 9, dt)
    motion.blend = damp(motion.blend, Math.min(1, pose.speed / 2.1), 11, dt)
    motion.phase = (motion.phase + (pose.distance - motion.distance) * Math.PI * 2 / (1.57 + motion.run * 0.78)) % (Math.PI * 2)
    motion.distance = pose.distance
    const breathing = still ? 0 : Math.sin(clock.elapsedTime * 1.67) * 0.009
    const stride = motion.blend * (0.44 + motion.run * 0.42)
    if (chest.current) {
      chest.current.rotation.x = 0.025 + stride * 0.092
      chest.current.rotation.z = Math.cos(motion.phase) * stride * 0.052
      chest.current.position.y = breathing + (still ? 0 : Math.abs(Math.sin(motion.phase)) * stride * 0.047)
    }
    for (let index = 0; index < 2; index++) {
      const phase = motion.phase + index * Math.PI
      const swing = Math.cos(phase)
      const knee = shins.current[index]
      const leg = legs.current[index]
      const arm = arms.current[index]
      const elbow = elbows.current[index]
      if (leg) leg.rotation.x = swing * stride
      if (knee) knee.rotation.x = -Math.max(0, Math.sin(phase)) * stride * 1.12 - 0.06
      if (arm) arm.rotation.x = -swing * stride * 0.71
      if (elbow) elbow.rotation.x = (0.14 + motion.run * 0.46) * (0.55 - swing * 0.38)
    }
    const positions = art.form.cloak.attributes.position
    const elapsed = still ? 0 : clock.elapsedTime
    for (let i = 0; i < positions.count; i++) {
      const offset = i * 3
      const x = art.original[offset], y = art.original[offset + 1], z = art.original[offset + 2]
      const hem = Math.max(0, (1.66 - y) / 1.32) ** 2
      const gust = still ? 0 : Math.sin(elapsed * (1.55 + motion.run) - x * 7 + y * 2.7)
      const gaitFolds = Math.sin(motion.phase + y * 3.1 + x * 2.6) * stride
      positions.setXYZ(i, x + hem * (gust * (0.027 + motion.run * 0.051) + gaitFolds * 0.027),
        y + hem * (0.08 * stride + gust * 0.018), z + hem * (0.22 * stride + gust * 0.048 + gaitFolds * 0.045))
    }
    positions.needsUpdate = true
    if (!still || stride > 0.001) art.form.cloak.computeVertexNormals()
  })

  return (
    <>
      <mesh ref={contact} rotation-x={-Math.PI / 2} renderOrder={1}>
        <planeGeometry args={[1.67, 1.34]} />
        <shaderMaterial vertexShader={lightVeilVertex} fragmentShader={lightVeilFragment} transparent depthWrite={false} uniforms={uniforms} />
      </mesh>
      <group ref={root} name="learner-avatar">
        <group ref={crown} position={[0, 1.61, 0.46]} visible={false}>
          <mesh><torusGeometry args={[0.61, 0.009, 5, 64]} /><meshBasicMaterial color="#ffe1a2" transparent opacity={0.78} /></mesh>
          <mesh><torusGeometry args={[0.54, 0.007, 5, 58]} /><meshBasicMaterial color="#eeb052" transparent opacity={0.65} /></mesh>
          <mesh rotation-z={Math.PI / 4}><torusGeometry args={[0.578, 0.007, 5, 4]} /><meshBasicMaterial color="#f2b96f" transparent opacity={0.53} /></mesh>
        </group>
        <group ref={chest}>
          <mesh geometry={art.form.face}><meshBasicMaterial color="#020204" toneMapped={false} /></mesh>
          <mesh geometry={art.form.hood.cloth} material={art.hoodFinish.material} />
          <mesh geometry={art.form.hood.piping} material={art.form.trim} />
          <mesh geometry={art.form.torso} material={art.torsoFinish.material} />
          <mesh geometry={art.form.belt} material={art.torsoFinish.material} />
          <mesh geometry={art.form.clasp} material={art.form.trim} />
          <mesh geometry={art.form.mantle} material={art.cloakFinish.material} />
          <mesh geometry={art.form.cloak} material={art.cloakFinish.material} />
          <primitive object={armor.body} dispose={null} />
          {[-1, 1].map((side, index) => <group key={side} ref={(node) => { arms.current[index] = node }} position={[side * 0.273, 1.514, -0.014]} rotation-z={side * 0.143}>
            <mesh geometry={art.form.upperArm} material={art.armFinishes[index].material} />
            <group ref={(node) => { elbows.current[index] = node }} position={[0, -0.29, 0]}>
              <mesh geometry={art.form.forearm} material={art.armFinishes[index].material} />
              <mesh geometry={art.form.gloves} material={art.armFinishes[index].material} />
              <primitive object={armor.vambraces[index]} dispose={null} />
            </group>
          </group>)}
        </group>
        {[-1, 1].map((side, index) => <group key={side} ref={(node) => { legs.current[index] = node }} position={[side * 0.126, 0.95, 0]}>
          <mesh geometry={art.form.thigh} material={art.legFinish.material} />
          <group ref={(node) => { shins.current[index] = node }} position={[0, -0.42, 0]}>
            <mesh geometry={art.form.shin} material={art.legFinish.material} />
            <mesh geometry={art.form.boots} material={art.legFinish.material} />
            <primitive object={armor.greaves[index]} dispose={null} />
          </group>
        </group>)}
      </group>
    </>
  )
}
