import { useMemo, useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Color, DoubleSide, Group, MeshStandardMaterial, Sprite, SRGBColorSpace } from 'three'
import { useStore } from 'zustand'
import { buildLearner } from '../models/learner'
import { damp, dampAngle } from '../world/playerMotor'
import { localPose, realmEmotes, realmWorld, remotePoses, realmKeyRock } from '../features/multiplayer/realmWorld'
import type { RealmEmoteState, RealmSeeker } from '../features/multiplayer/realmWorld'
import type { AvatarAppearance } from '../features/realm/accountData'
import { realmUi } from '../features/realm/realmUi'
import { groundAt } from '../world/collision'

function makeLabel(name: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 106
  const context = canvas.getContext('2d')
  if (context) {
    context.font = '600 40px Georgia'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillStyle = '#201321de'
    const width = Math.min(512, context.measureText(name).width + 57)
    context.fillRect((512 - width) / 2, 16, width, 74)
    context.strokeStyle = '#a47b4f'
    context.strokeRect((514 - width) / 2, 17, width - 2, 72)
    context.fillStyle = '#ffe0a2'
    context.fillText(name, 256, 55, 453)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

function makeEmoteLabel(id: RealmEmoteState['id']) {
  const definition = realmEmotes.find(emote => emote.id === id) ?? realmEmotes[0]
  const canvas = document.createElement('canvas')
  canvas.width = 520
  canvas.height = 156
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#160f1ddd'
    context.beginPath(); context.roundRect(15, 15, 490, 126, 34); context.fill()
    context.strokeStyle = '#d4a05b'; context.lineWidth = 5; context.stroke()
    context.textAlign = 'left'; context.textBaseline = 'middle'
    context.font = '64px "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
    context.fillText(definition.icon, 42, 78)
    context.fillStyle = '#ffe6b2'; context.font = '600 32px Georgia'; context.fillText(definition.caption, 132, 73)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

type Rig = ReturnType<typeof buildLearner>
const accent = { gold: '#d3a467', silver: '#b5c4d8', jade: '#5aa595' }

function SeekerFigure({ rig, person, avatar, emote, self = false, preview = false, reduced }: {
  rig: Rig; person?: RealmSeeker; avatar: AvatarAppearance; emote?: RealmEmoteState; self?: boolean; preview?: boolean; reduced: boolean
}) {
  const group = useRef<Group>(null)
  const arms = useRef<(Group | null)[]>([])
  const elbows = useRef<(Group | null)[]>([])
  const legs = useRef<(Group | null)[]>([])
  const shins = useRef<(Group | null)[]>([])
  const chest = useRef<Group>(null)
  const nameSprite = useRef<Sprite>(null)
  const emoteSprite = useRef<Sprite>(null)
  const mantle = useRef<Group>(null)
  const wasVisible = useRef(false)
  const name = person?.username || person?.name || avatar.name || 'Seeker'
  const colors = useMemo(() => {
    const cloth = (color: string) => new MeshStandardMaterial({ color, roughness: 0.83, side: DoubleSide })
    const robe = cloth(avatar.robe)
    const cloak = cloth(avatar.cloak)
    return { robe, cloak, accent: cloth(accent[avatar.accent]), face: cloth('#0b090e') }
  }, [avatar.robe, avatar.cloak, avatar.accent])
  const label = useMemo(() => makeLabel(name), [name])
  const emoteLabel = useMemo(() => emote ? makeEmoteLabel(emote.id) : null, [emote?.id])
  useEffect(() => () => { for (const material of Object.values(colors)) material.dispose() }, [colors])
  useEffect(() => () => label.dispose(), [label])
  useEffect(() => () => emoteLabel?.dispose(), [emoteLabel])
  useFrame(({ clock }, delta) => {
    const root = group.current
    if (!root) return
    if (preview) return
    const sample = person && remotePoses.get(person.id)
    const packet = sample && performance.now() - sample.at < 2500 && sample.packet.visible ? sample.packet : undefined
    const position = self ? (localPose.visible ? localPose.position : undefined) : person?.offline ? person.position : packet
    root.visible = Boolean(position)
    if (!position) { wasVisible.current = false; return }
    const dt = Math.min(0.11, delta)
    const angle = self ? localPose.yaw : packet?.yaw ?? -0.4
    const interpolate = wasVisible.current && !self
    root.position.set(
      interpolate ? damp(root.position.x, position.x, 12, dt) : position.x,
      interpolate ? damp(root.position.y, position.y, 12, dt) : position.y,
      interpolate ? damp(root.position.z, position.z, 12, dt) : position.z,
    )
    root.rotation.y = interpolate ? dampAngle(root.rotation.y, angle, 13, dt) : angle
    wasVisible.current = true
    const gait = self ? localPose.gait : packet?.gait
    const distance = self || !localPose.visible ? Infinity : Math.hypot(position.x - localPose.position.x, position.z - localPose.position.z)
    if (nameSprite.current) nameSprite.current.visible = distance < 7.5
    const t = clock.elapsedTime
    const activeEmote = Boolean(emote && performance.now() - emote.at < 2400)
    if (emoteSprite.current) {
      emoteSprite.current.visible = Boolean(activeEmote)
      if (activeEmote) emoteSprite.current.position.y = 2.68 + (reduced ? 0 : Math.sin(t * 3.6) * 0.06)
    }
    colors.robe.emissive.set(person?.offline ? '#050407' : avatar.robe)
    colors.robe.emissiveIntensity = person?.offline ? 0.03 : 0.18
    colors.cloak.emissive.set(person?.offline ? '#050407' : avatar.cloak)
    colors.cloak.emissiveIntensity = person?.offline ? 0.02 : 0.12
    const stride = gait === 'run' ? 0.72 : gait === 'walk' ? 0.36 : 0
    const speed = gait === 'run' ? 10 : gait === 'walk' ? 6 : 1.67
    const phase = gait === 'idle' || !gait ? t * speed : t * speed
    const motion = stride || 0
    if (chest.current) {
      chest.current.rotation.x = gait === 'run' ? 0.075 : gait === 'walk' ? 0.035 : 0.018
      chest.current.rotation.z = Math.cos(phase) * motion * 0.045
      chest.current.position.y = reduced ? 0 : Math.sin(t * 1.67) * (gait === 'idle' ? 0.008 : 0.003)
    }
    for (let i = 0; i < 2; i++) {
      const swing = Math.cos(phase + i * Math.PI)
      if (arms.current[i]) arms.current[i]!.rotation.x = -swing * motion * (gait === 'run' ? 0.95 : 0.77)
      if (elbows.current[i]) elbows.current[i]!.rotation.x = (0.12 + (gait === 'run' ? 0.44 : 0.18)) * (0.62 - swing * 0.28)
      if (legs.current[i]) legs.current[i]!.rotation.x = swing * motion
      if (shins.current[i]) shins.current[i]!.rotation.x = -Math.max(0, Math.sin(phase + i * Math.PI)) * motion * (gait === 'run' ? 1.3 : 1.05) - 0.035
    }
    if (activeEmote && emote && !reduced) {
      const elapsed = performance.now() - emote.at
      const pulse = Math.sin(elapsed / 130)
      if (emote.id === 'wave' && arms.current[0]) arms.current[0].rotation.z = -0.7 + pulse * 0.18
      if (emote.id === 'dance') {
        if (chest.current) chest.current.rotation.z += pulse * 0.14
        for (let i = 0; i < 2; i++) if (arms.current[i]) arms.current[i]!.rotation.z = (i ? -1 : 1) * (0.32 + pulse * 0.1)
      }
      if (emote.id === 'cheer') for (let i = 0; i < 2; i++) if (arms.current[i]) arms.current[i]!.rotation.z = (i ? -1 : 1) * 0.62
      if (emote.id === 'shrug') for (let i = 0; i < 2; i++) if (arms.current[i]) arms.current[i]!.rotation.z = (i ? -1 : 1) * 0.22
      if (emote.id === 'oops' && chest.current) chest.current.rotation.z += pulse * 0.08
      if (emote.id === 'nap' && chest.current) chest.current.rotation.x = 0.18
    }
    if (mantle.current) mantle.current.rotation.x = reduced ? 0 : 0.009 * Math.sin(t * 1.2) + stride * 0.07
  })
  return <group ref={group} visible={preview}>
    <group scale={avatar.preset === 'warden' ? [1.11,1.04,1.06] : avatar.preset === 'scribe' ? [0.92,0.98,0.94] : 1}>
      <mesh geometry={rig.face} material={colors.face} dispose={null} />
      <mesh geometry={rig.hood.cloth} material={colors.cloak} dispose={null} />
      <mesh geometry={rig.hood.piping} material={colors.accent} dispose={null} />
      <mesh geometry={rig.torso} material={colors.robe} dispose={null} />
      <mesh geometry={rig.belt} material={colors.cloak} dispose={null} />
      <mesh geometry={rig.clasp} material={colors.accent} dispose={null} />
      <group ref={mantle}>
        <mesh geometry={rig.mantle} material={avatar.preset === 'scribe' ? colors.accent : colors.cloak} dispose={null} />
        <mesh geometry={rig.cloak} material={colors.cloak} dispose={null} />
      </group>
      <group ref={chest}>
      {[-1, 1].map((side, i) => <group key={side} ref={node => { arms.current[i] = node }} position={[side * 0.273, 1.514, 0]} rotation-z={side * 0.14}>
        <mesh geometry={rig.upperArm} material={colors.robe} dispose={null} />
        <group ref={node => { elbows.current[i] = node }} position-y={-0.29}><mesh geometry={rig.forearm} material={colors.robe} dispose={null} />
          <mesh geometry={rig.gloves} material={colors.cloak} dispose={null} /></group>
      </group>)}
      </group>
      {[-1, 1].map((side, i) => <group key={side} ref={node => { legs.current[i] = node }} position={[side * 0.126, 0.95, 0]}>
        <mesh geometry={rig.thigh} material={colors.robe} dispose={null} />
        <group ref={node => { shins.current[i] = node }} position-y={-0.42}><mesh geometry={rig.shin} material={colors.robe} dispose={null} />
          <mesh geometry={rig.boots} material={colors.cloak} dispose={null} /></group>
      </group>)}
    </group>
    {!self && <sprite ref={nameSprite} position={[0, 2.48, 0]} scale={[2.8, 0.58, 1]} visible={false}>
      <spriteMaterial map={label} transparent depthWrite={false} toneMapped={false} />
    </sprite>}
    {emoteLabel && <sprite ref={emoteSprite} position={[0, 2.68, 0]} scale={[2.35, 0.7, 1]} visible={false}>
      <spriteMaterial map={emoteLabel} transparent depthWrite={false} toneMapped={false} />
    </sprite>}
  </group>
}

function RegistryBoard({ seekers }: { seekers: readonly RealmSeeker[] }) {
  const rankedSeekers = useMemo(() => [...seekers].sort((a, b) => Number(a.offline) - Number(b.offline) || Number(b.published) - Number(a.published) || a.name.localeCompare(b.name)), [seekers])
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 900; canvas.height = 560
    const context = canvas.getContext('2d')
    if (context) {
      context.fillStyle = '#120d14'; context.fillRect(0, 0, canvas.width, canvas.height)
      context.strokeStyle = '#c8954f'; context.lineWidth = 10; context.strokeRect(16, 16, canvas.width - 32, canvas.height - 32)
      context.strokeStyle = '#60442c'; context.lineWidth = 3; context.strokeRect(32, 32, canvas.width - 64, canvas.height - 64)
      context.textAlign = 'center'; context.fillStyle = '#f5d69b'; context.font = '700 42px Georgia'; context.fillText('REALM LEADERBOARD', 450, 87)
      context.font = '22px Georgia'; context.fillStyle = '#bd9764'; context.fillText('Seekers of the shared courtyard', 450, 120)
      context.textAlign = 'left'; context.font = '26px Georgia'
      rankedSeekers.slice(0, 10).forEach((seeker, index) => {
        const y = 174 + index * 34
        const robe = seeker.avatar.robe, cloak = seeker.avatar.cloak, accentColor = accent[seeker.avatar.accent]
        context.fillStyle = seeker.offline ? '#5b5260' : '#7dffc1'; context.beginPath(); context.arc(66, y - 8, 7, 0, Math.PI * 2); context.fill()
        context.fillStyle = '#bd9764'; context.font = '20px Georgia'; context.fillText(`${index + 1}`, 84, y - 1)
        context.fillStyle = cloak; context.beginPath(); context.arc(116, y - 13, 9, 0, Math.PI * 2); context.fill()
        context.fillStyle = robe; context.beginPath(); context.moveTo(103, y + 8); context.quadraticCurveTo(116, y - 5, 129, y + 8); context.closePath(); context.fill()
        context.strokeStyle = accentColor; context.lineWidth = 2; context.stroke()
        context.fillStyle = seeker.offline ? '#958b98' : '#ffe7b2'; context.font = '26px Georgia'; context.fillText(`@${seeker.username || seeker.name}`, 148, y)
        context.textAlign = 'right'; context.font = '18px Georgia'; context.fillStyle = seeker.offline ? '#665d69' : '#9bd8bb'; context.fillText(seeker.offline ? 'AWAY' : 'IN THE REALM', 790, y)
        context.textAlign = 'left'; context.font = '26px Georgia'
      })
      if (!rankedSeekers.length) { context.textAlign = 'center'; context.fillStyle = '#958b98'; context.font = '24px Georgia'; context.fillText('No seekers have entered yet', 450, 210) }
    }
    const result = new CanvasTexture(canvas); result.colorSpace = SRGBColorSpace; return result
  }, [rankedSeekers])
  useEffect(() => () => texture.dispose(), [texture])
  return <group position={[7.4, 3.15, 11.4]} rotation-y={-0.35}>
    <mesh position={[0, 0, -0.08]}><boxGeometry args={[4.8, 3.35, 0.16]} /><meshStandardMaterial color="#3a2119" roughness={0.68} metalness={0.42} /></mesh>
    <mesh position={[0, 0, 0.02]}><planeGeometry args={[4.58, 2.85]} /><meshBasicMaterial map={texture} toneMapped={false} /></mesh>
    <mesh position-y={1.54}><boxGeometry args={[5.05, 0.12, 0.22]} /><meshStandardMaterial color="#c8954f" roughness={0.42} metalness={0.65} /></mesh>
    <mesh position-y={-1.54}><boxGeometry args={[5.05, 0.12, 0.22]} /><meshStandardMaterial color="#c8954f" roughness={0.42} metalness={0.65} /></mesh>
    <pointLight position={[0, 0, 0.4]} color="#ffc778" intensity={1.5} distance={7} decay={2} />
  </group>
}

function useSeekerRig() {
  const rig = useMemo(buildLearner, [])
  useEffect(() => () => {
    const { hood, ...pieces } = rig
    hood.cloth.dispose(); hood.piping.dispose()
    for (const piece of Object.values(pieces)) piece.dispose()
  }, [rig])
  return rig
}

export function SeekerPreviewFigure({ avatar }: { avatar: AvatarAppearance }) {
  const rig = useSeekerRig()
  return <SeekerFigure rig={rig} avatar={avatar} self preview reduced />
}

export function RealmVisitors({ reduced }: { reduced: boolean }) {
  const { seekers, local, localId, emotes } = useStore(realmWorld)
  const rig = useSeekerRig()
  return <>
    <RegistryBoard seekers={seekers} />
    {local && <SeekerFigure rig={rig} avatar={local} emote={localId ? emotes[localId] : undefined} self reduced={reduced} />}
    {seekers.map(person => <SeekerFigure key={person.id} rig={rig} person={person} avatar={person.avatar} emote={emotes[person.id]} reduced={reduced} />)}
  </>
}

const keyGold = new Color('#ffc36b')

export function RealmKeyEffect({ reduced }: { reduced: boolean }) {
  const panel = useStore(realmUi, state => state.panel)
  const key = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (key.current) {
      key.current.rotation.y = reduced ? 0 : clock.elapsedTime * 0.72
      key.current.position.y = 0.99 + (reduced ? 0 : Math.sin(clock.elapsedTime * 2) * 0.07)
    }
  })
  if (panel !== 'key') return null
  return <group position={[realmKeyRock.x, groundAt(realmKeyRock.x, realmKeyRock.z), realmKeyRock.z]}>
    <group ref={key} position-y={0.99}>
      <mesh position-y={0.19}><torusGeometry args={[0.14, 0.021, 7, 24]} /><meshBasicMaterial color={keyGold} toneMapped={false} /></mesh>
      <mesh position-y={-0.075}><boxGeometry args={[0.047, 0.31, 0.043]} /><meshBasicMaterial color={keyGold} toneMapped={false} /></mesh>
      <mesh position={[0.062,-0.20,0]}><boxGeometry args={[0.14, 0.047, 0.045]} /><meshBasicMaterial color={keyGold} toneMapped={false} /></mesh>
      <pointLight color={keyGold} intensity={4.3} distance={3} decay={2} />
    </group>
  </group>
}
