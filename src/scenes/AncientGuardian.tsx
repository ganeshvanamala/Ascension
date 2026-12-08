import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Group, Mesh, OctahedronGeometry, PointLight, SphereGeometry, Vector3 } from 'three'
import { lightVeilFragment, lightVeilVertex } from '../shaders/atmosphere'
import { sculptedLoft } from '../models/figures'
import type { LoftRing } from '../models/figures'
import { GeometryBatch } from '../models/geometryBatch'
import type { Point } from '../models/geometryBatch'
import type { createPalaceMaterials, PalaceMaterial } from '../materials/palaceMaterials'
import { gateZ, guardianPosition } from '../world/courtyard'
import type { Exploration } from '../world/exploration'
import { dampAngle } from '../world/playerMotor'

type Palette = ReturnType<typeof createPalaceMaterials>['materials']
const coreHeight = 1.32

function createSage(palette: Palette) {
  const body = new GeometryBatch()
  const loft = (material: PalaceMaterial, rings: LoftRing[], folds = 0) =>
    body.add(material, sculptedLoft(rings, 24, folds), [0, 0, 0])
  const oval = (material: PalaceMaterial, point: Point, scale: Point) =>
    body.add(material, new SphereGeometry(1, 14, 10), point, undefined, scale)
  const face = new SphereGeometry(1, 40, 28).scale(0.151, 0.219, 0.132).translate(0, 1.873, 0.041)
  const features = face.attributes.position
  for (let i = 0; i < features.count; i++) {
    const x = Math.abs(features.getX(i)), y = features.getY(i), z = features.getZ(i)
    if (z < 0.061) continue
    const plane = (px: number, py: number, width: number, height: number) =>
      Math.exp(-(((x - px) / width) ** 2 + ((y - py) / height) ** 2))
    const bridge = 0.024 * plane(0, 1.923, 0.024, 0.056)
    const nose = 0.048 * plane(0, 1.882, 0.023, 0.030) + 0.014 * plane(0.026, 1.877, 0.014, 0.018)
    const cheek = 0.010 * plane(0.093, 1.883, 0.034, 0.031)
    const socket = 0.016 * plane(0.065, 1.941, 0.030, 0.021)
    features.setZ(i, z + bridge + nose + cheek - socket)
  }
  face.computeVertexNormals()

  loft('sageIvory', [
    [0.035, 0, -0.025, 0.51, 0.32], [0.14, 0.018, -0.012, 0.49, 0.31], [0.46, 0.01, 0, 0.365, 0.27],
    [1.03, 0, 0.004, 0.248, 0.185], [1.2, 0, 0.005, 0.259, 0.182], [1.5, 0, 0.013, 0.371, 0.223],
    [1.63, 0, -0.026, 0.323, 0.183], [1.75, 0, -0.028, 0.129, 0.108],
  ], 0.13)
  loft('sageLining', [[1.005, 0, 0, 0.256, 0.19], [1.07, 0, 0, 0.256, 0.20], [1.14, 0, 0, 0.249, 0.193]], 0.028)
  oval('sageGold', [0.04, 1.066, 0.182], [0.105, 0.063, 0.057])
  loft('sageGold', [[0.073, 0, -0.025, 0.514, 0.312], [0.085, 0, -0.023, 0.515, 0.311],
    [0.104, 0.006, -0.02, 0.506, 0.308]], 0.1)
  for (const side of [-1, 1]) {
    oval('sageLeather', [side * 0.17, 0.045, 0.17], [0.104, 0.065, 0.163])
    oval('sageGold', [side * 0.314, 1.566, 0.006], [0.213, 0.102, 0.228])
    oval('gold', [side * 0.385, 1.512, 0.035], [0.173, 0.065, 0.192])
    body.curve('sageGold', [[side * 0.29, 1.38, 0.193], [side * 0.205, 1.1, 0.179],
      [side * 0.155, 0.7, 0.22], [side * 0.195, 0.13, 0.29]], 0.019, 14)
    body.curve('sageIvory', [[side * 0.37, 1.49, 0], [side * 0.443, 1.26, 0.055], [side * 0.53, 1.11, 0.204]], 0.104, 10)
    body.curve('sageLining', [[side * 0.407, 1.48, -0.072], [side * 0.478, 1.18, -0.024],
      [side * 0.54, 0.81, -0.056], [side * 0.64, 0.48, -0.132]], 0.042, 13)
    for (let ridge = 0; ridge < 4; ridge++) {
      const offset = ridge * 0.031
      body.curve(ridge === 1 ? 'sageGold' : 'sageLining',
        [[side * (0.22 + offset), 1.55, 0.179], [side * (0.32 + offset), 1.63 - offset * 0.46, 0.17],
          [side * (0.411 + offset), 1.553 - offset * 0.46, 0.133]], 0.009, 9)
    }
    body.curve('sageIvory', [[side * 0.118, 0.95, 0.198], [side * 0.091, 0.64, 0.254],
      [side * 0.142, 0.31, 0.309], [side * 0.114, 0.11, 0.321]], 0.023, 13)
  }
  oval('sageSkin', [-0.527, 1.111, 0.228], [0.077, 0.064, 0.09])
  oval('sageSilver', [0, 1.886, -0.067], [0.164, 0.238, 0.146])
  body.add('sageSkin', face, [0, 0, 0])
  oval('sageSilver', [0, 2.065, -0.053], [0.146, 0.107, 0.144])
  oval('sageSilver', [-0.021, 2.194, -0.069], [0.088, 0.076, 0.087])
  body.ring('sageGold', [-0.019, 2.142, -0.070], 0.072, 0.008, 18, true)
  body.curve('sageIvory', [[-0.090, 2.193, -0.041], [-0.055, 2.247, -0.045],
    [0.01, 2.254, -0.081], [0.044, 2.211, -0.125]], 0.012, 12)
  loft('sageSilver', [
    [1.152, 0.025, 0.208, 0.016, 0.016], [1.238, 0.018, 0.229, 0.058, 0.052],
    [1.373, -0.014, 0.233, 0.1, 0.069], [1.552, -0.012, 0.191, 0.12, 0.085],
    [1.699, 0.001, 0.151, 0.132, 0.077], [1.8, 0, 0.146, 0.132, 0.066],
  ], 0.24)
  for (const side of [-1, 1]) {
    oval('sageSkin', [side * 0.146, 1.868, 0.024], [0.025, 0.052, 0.021])
    oval('sageLeather', [side * 0.064, 1.937, 0.151], [0.026, 0.008, 0.006])
    oval('sageIvory', [side * 0.062, 1.936, 0.155], [0.013, 0.004, 0.003])
    oval('dark', [side * 0.062, 1.937, 0.159], [0.005, 0.005, 0.002])
    body.curve('sageSkin', [[side * 0.036, 1.929, 0.171], [side * 0.067, 1.924, 0.156],
      [side * 0.095, 1.929, 0.143]], 0.006, 9)
    body.curve('sageSilver', [[side * 0.029, 1.956, 0.173], [side * 0.059, 1.962, 0.157],
      [side * 0.098, 1.955, 0.144]], 0.009, 9)
    body.curve('sageSilver', [[side * 0.011, 1.842, 0.197], [side * 0.054, 1.83, 0.204],
      [side * 0.096, 1.795, 0.194]], 0.014, 10)
    for (let strand = 0; strand < 5; strand++) {
      const x = 0.019 + strand * 0.021
      body.curve('sageSilver',
        [[side * x, 1.778 - strand * 0.029, 0.217], [side * (x * 0.93 + 0.012), 1.552, 0.273],
          [side * (x * 0.81), 1.398, 0.29], [side * (x * 0.39), 1.23 + strand * 0.02, 0.258]], 0.011, 12)
      body.curve('sageSilver', [[side * (0.039 + strand * 0.018), 2.14, 0.053 - strand * 0.023],
        [side * (0.082 + strand * 0.021), 2.065, 0.03 - strand * 0.032],
        [side * (0.1 + strand * 0.021), 1.905, -0.053 - strand * 0.022]], 0.011, 10)
    }
  }
  for (let i = 0; i < 19; i++) {
    const angle = Math.PI * i / 18
    oval(i % 5 ? 'sageLeather' : 'sageGold', [Math.cos(angle) * 0.251,
      1.59 - Math.sin(angle) * 0.404, 0.162 + Math.sin(angle) * 0.065], [0.026, 0.027, 0.026])
  }

  const staff = new GeometryBatch()
  staff.rod('sageGold', [0, -1.13, 0], [0, 1.17, 0], 0.028, 0.035, 10)
  staff.rod('sageLeather', [0, -0.09, 0], [0, 0.23, 0], 0.042, 0.042, 10)
  staff.ring('sageGold', [0, coreHeight, 0], 0.236, 0.015, 32)
  staff.ring('sageGold', [0, coreHeight, 0], 0.309, 0.013, 36, true)
  staff.ring('sageGold', [0, coreHeight, 0.028], 0.166, 0.011, 28)
  staff.add('glow', new OctahedronGeometry(0.089, 0), [0, coreHeight, 0], undefined, [0.9, 1.3, 0.9])
  for (const y of [-1.08, -0.19, -0.087, 0.012, 0.213, 0.333, 0.97, 1.1]) {
    staff.ring('bronze', [0, y, 0], 0.041, 0.007, 16, true)
  }
  for (const side of [-1, 1]) staff.curve('sageGold', [[0, 0.96, 0], [side * 0.113, 1.168, 0.058],
    [side * 0.207, 1.31, 0.02], [side * 0.173, 1.485, -0.021]], 0.012, 12)
  staff.add('sageSkin', new SphereGeometry(1, 12, 8), [0, 0, 0.022], undefined, [0.074, 0.088, 0.074])
  return { body: body.build(palette), staff: staff.build(palette) }
}

export function AncientGuardian({ palette, exploration, reduced }: { palette: Palette; exploration: Exploration; reduced: boolean }) {
  const art = useMemo(() => createSage(palette), [palette])
  const figure = useRef<Group>(null)
  const staff = useRef<Group>(null)
  const spark = useRef<Mesh>(null)
  const light = useRef<PointLight>(null)
  const halo = useRef<Mesh>(null)
  const haloInk = useMemo(() => ({ color: { value: new Color('#80fff0') }, strength: { value: 0.36 } }), [])
  const worldCore = useMemo(() => new Vector3(), [])
  const seal = useMemo(() => new Vector3(0, 7.75, gateZ + 0.87), [])
  useEffect(() => () => {
    for (const group of [art.body, art.staff]) group.traverse((object) => { if (object instanceof Mesh) object.geometry.dispose() })
  }, [art])

  useFrame(({ clock, camera }, delta) => {
    if (!figure.current || !staff.current || !spark.current) return
    const { position } = exploration.player
    const { sequence, sequenceProgress } = exploration.state
    const x = position.x - guardianPosition.x, z = position.z - guardianPosition.z
    const engaged = Math.hypot(x, z) < 2.85 || sequence === 'dialogue' || sequence === 'blessing'
    const heading = engaged ? Math.atan2(x, z) : 0.12
    figure.current.rotation.y = reduced ? heading : dampAngle(figure.current.rotation.y, heading, 5.2, Math.min(delta, 0.11))
    art.body.scale.y = reduced ? 1 : 1 + Math.sin(clock.elapsedTime * 1.62) * 0.004
    const blessing = sequence === 'blessing' && !reduced
    const lift = blessing ? Math.min(1, sequenceProgress * 5, (1 - sequenceProgress) * 4) : 0
    staff.current.position.y = 1.115 + lift * 0.34
    staff.current.rotation.z = -0.06 + lift * 0.29
    if (light.current) light.current.intensity = 4.8 + lift * 7.6
    haloInk.strength.value = 0.29 + lift * 0.37
    if (halo.current) {
      staff.current.getWorldQuaternion(halo.current.quaternion)
      halo.current.quaternion.invert().multiply(camera.quaternion)
    }
    spark.current.visible = blessing && sequenceProgress > 0.24 && sequenceProgress < 0.88
    if (spark.current.visible) {
      worldCore.set(0, coreHeight, 0)
      staff.current.localToWorld(worldCore)
      const t = Math.min(1, (sequenceProgress - 0.24) / 0.63)
      spark.current.position.copy(worldCore).lerp(seal, t)
      spark.current.position.y += Math.sin(t * Math.PI) * 1.02
      spark.current.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.52)
    }
  })

  return <>
    <group ref={figure} position={[guardianPosition.x, guardianPosition.y, guardianPosition.z]}>
      <primitive object={art.body} dispose={null} />
      <group ref={staff} position={[0.529, 1.115, 0.237]}>
        <primitive object={art.staff} dispose={null} />
        <pointLight ref={light} position={[0, coreHeight, 0]} color="#a8ffdf" intensity={4.8} distance={3.1} decay={2} />
        <mesh ref={halo} position={[0, coreHeight, 0]} renderOrder={3}>
          <planeGeometry args={[0.98, 0.98]} />
          <shaderMaterial vertexShader={lightVeilVertex} fragmentShader={lightVeilFragment}
            transparent depthWrite={false} uniforms={haloInk} />
        </mesh>
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.033}>
        <torusGeometry args={[0.54, 0.011, 5, 48]} />
        <meshBasicMaterial color="#ead09a" transparent opacity={0.42} depthWrite={false} />
      </mesh>
    </group>
    <mesh ref={spark} visible={false}>
      <sphereGeometry args={[0.105, 14, 10]} />
      <meshBasicMaterial color="#ffde8b" />
    </mesh>
  </>
}
