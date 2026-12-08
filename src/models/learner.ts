import {
  BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, MeshStandardMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sculptedLoft } from './figures'

// The front of the character faces local -Z. The hood wraps around the opening.
function hoodShell() {
  const profile = [
    [1.53, 0.11, 0.104, 0.014, 0.92], [1.59, 0.123, 0.136, 0.001, 0.83],
    [1.68, 0.146, 0.162, -0.016, 0.72], [1.78, 0.155, 0.173, -0.027, 0.72],
    [1.88, 0.146, 0.177, -0.021, 0.64], [1.96, 0.12, 0.158, 0.005, 0.43],
    [2.025, 0.074, 0.108, 0.041, 0.16], [2.062, 0.014, 0.027, 0.073, 0.02],
    [2.067, 0.001, 0.001, 0.074, 0],
  ]
  const sides = 42
  const positions: number[] = [], uv: number[] = [], indices: number[] = []
  const rims: [Vector3[], Vector3[]] = [[], []]
  for (const [row, [height, width, depth, z, gap]] of profile.entries()) {
    const v = row / (profile.length - 1)
    for (let i = 0; i <= sides; i++) {
      const u = i / sides
      const angle = (u * 2 - 1) * (Math.PI - gap)
      const fold = 1 + Math.cos(angle * 8 + v * 5) * 0.028 * Math.sin(v * Math.PI)
      const x = Math.sin(angle) * width * fold
      const back = z + Math.cos(angle) * depth * fold
      positions.push(x, height, back)
      uv.push(u, v)
      if (i === 0) rims[0].push(new Vector3(x, height, back))
      if (i === sides) rims[1].push(new Vector3(x, height, back))
      if (row && i) {
        const next = row * (sides + 1) + i
        const prior = next - sides - 1
        indices.push(prior - 1, prior, next - 1, next - 1, prior, next)
      }
    }
  }
  const cloth = new BufferGeometry()
  cloth.setAttribute('position', new Float32BufferAttribute(positions, 3))
  cloth.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  cloth.setIndex(indices)
  cloth.computeVertexNormals()
  const pipingParts = rims.map((edge) => new TubeGeometry(new CatmullRomCurve3(edge), 25, 0.011, 6))
  const piping = mergeGeometries(pipingParts)!
  pipingParts.forEach((geometry) => geometry.dispose())
  return { cloth, piping }
}

function drape(mantle: boolean) {
  const columns = 44, rows = mantle ? 13 : 27
  const positions: number[] = [], uv: number[] = [], indices: number[] = []
  for (let row = 0; row <= rows; row++) {
    const v = row / rows
    for (let column = 0; column <= columns; column++) {
      const u = column / columns
      const across = 2 * u - 1
      const angle = across * (mantle ? 2.52 + v * 0.06 : 2.08 - 0.57 * v)
      const shoulder = Math.sin(Math.min(v * 2.4, 1) * Math.PI / 2)
      const width = mantle ? 0.16 + 0.256 * shoulder : 0.285 + 0.34 * v
      const depth = mantle ? 0.104 + 0.137 * shoulder : 0.136 + 0.214 * v
      const pleat = (
        Math.cos(across * 17.4 + v * 1.1) * 0.58 + Math.cos(across * 28.9 - v * 2.3) * 0.24 +
        Math.sin(across * 11.4 + v * 4.4) * 0.18
      ) * (mantle ? 0.009 + 0.021 * v : 0.019 + 0.073 * v)
      const edge = Math.abs(across)
      const y = mantle
        ? 1.714 - v * (0.29 + 0.07 * edge) + Math.cos(angle) * 0.019
        : 1.628 - 1.482 * v - 0.09 * edge * (1 - v) + v ** 4 * (0.13 * edge ** 9 + 0.033 * Math.cos(across * 19))
      positions.push(Math.sin(angle) * (width + pleat * 0.41) + (mantle ? 0 : 0.04 * v * v),
        y, (depth + pleat) * Math.cos(angle) + (mantle ? 0.016 : 0.084 + 0.085 * v));
      uv.push(u, v)
      if (row && column) {
        const next = row * (columns + 1) + column
        const prior = next - columns - 1
        indices.push(prior - 1, next, prior, prior - 1, next - 1, next)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function buildLearner() {
  const hood = hoodShell()
  const cloak = drape(false), mantle = drape(true)
  const torso = sculptedLoft([
    [0.865, 0, 0.012, 0.192, 0.101], [0.935, 0, 0.008, 0.221, 0.13], [0.99, 0, -0.004, 0.199, 0.135],
    [1.074, 0, -0.012, 0.176, 0.139], [1.151, 0, -0.013, 0.178, 0.139], [1.258, 0, -0.012, 0.20, 0.149],
    [1.382, 0, -0.006, 0.234, 0.153], [1.48, 0, -0.002, 0.263, 0.147], [1.553, 0, 0.026, 0.248, 0.126],
    [1.626, 0, 0.016, 0.181, 0.109], [1.67, 0, 0.009, 0.112, 0.09], [1.73, 0, 0.008, 0.086, 0.079],
  ], 38, 0.065)
  const belt = sculptedLoft([
    [0.998, 0, -0.008, 0.187, 0.139], [1.007, 0, -0.009, 0.196, 0.146], [1.024, 0, -0.011, 0.186, 0.147],
    [1.067, 0, -0.014, 0.184, 0.146], [1.087, 0, -0.014, 0.191, 0.147], [1.099, 0, -0.013, 0.181, 0.141],
  ], 38)
  const upperArm = sculptedLoft([
    [-0.34, 0, 0.003, 0.062, 0.064], [-0.285, 0, 0.006, 0.068, 0.071], [-0.193, 0, 0.003, 0.077, 0.077],
    [-0.10, 0, 0.005, 0.085, 0.083], [-0.018, 0, 0.013, 0.089, 0.092], [0.048, 0, 0.013, 0.047, 0.055],
  ], 22, 0.054)
  const forearm = sculptedLoft([
    [-0.304, 0, -0.013, 0.044, 0.044], [-0.278, 0, -0.008, 0.051, 0.05], [-0.253, 0, -0.004, 0.055, 0.052],
    [-0.219, 0, 0.014, 0.052, 0.051], [-0.17, 0, 0.02, 0.055, 0.052], [-0.096, 0, 0.016, 0.064, 0.059],
    [-0.026, 0, 0.013, 0.069, 0.066], [0.021, 0, 0.006, 0.06, 0.064],
  ], 22, 0.035)
  const gloves = sculptedLoft([
    [-0.398, -0.004, -0.032, 0.019, 0.019], [-0.379, 0, -0.024, 0.038, 0.03],
    [-0.335, 0, -0.017, 0.048, 0.034], [-0.304, 0, -0.014, 0.046, 0.038], [-0.281, 0, -0.01, 0.039, 0.039],
  ], 18)
  const thigh = sculptedLoft([
    [-0.442, 0, -0.007, 0.066, 0.068], [-0.33, 0, 0.009, 0.076, 0.076], [-0.205, 0, 0.014, 0.092, 0.090],
    [-0.105, 0, 0.004, 0.105, 0.102], [0.018, 0, 0.008, 0.107, 0.111],
  ], 22, 0.052)
  const shin = sculptedLoft([
    [-0.444, 0, 0.003, 0.049, 0.05], [-0.37, 0, 0.011, 0.053, 0.055], [-0.295, 0, 0.021, 0.066, 0.067],
    [-0.18, 0, 0.025, 0.076, 0.077], [-0.09, 0, 0.007, 0.076, 0.078], [0.022, 0, -0.008, 0.064, 0.066],
  ], 22, 0.04)
  const boots = sculptedLoft([
    [-0.515, 0, -0.046, 0.061, 0.122], [-0.496, 0, -0.049, 0.067, 0.135], [-0.464, 0, -0.045, 0.063, 0.123],
    [-0.429, 0, -0.03, 0.057, 0.087], [-0.39, 0, -0.007, 0.054, 0.055], [-0.336, 0, 0.001, 0.058, 0.058],
  ], 24, 0.024)
  const face = new SphereGeometry(1, 24, 16).scale(0.12, 0.183, 0.105).translate(0, 1.768, -0.022)
  const hardware: BufferGeometry[] = [
    new TorusGeometry(0.057, 0.007, 6, 4).scale(1, 1.25, 1).translate(0, 1.042, -0.178),
    new SphereGeometry(1, 16, 10).scale(0.036, 0.048, 0.018).translate(0, 1.041, -0.174),
  ]
  for (const side of [-1, 1]) {
    hardware.push(new TorusGeometry(0.032, 0.008, 6, 14).translate(side * 0.171, 1.524, -0.133))
    const cord = new CatmullRomCurve3([
      new Vector3(side * 0.169, 1.52, -0.135), new Vector3(side * 0.095, 1.473, -0.153),
      new Vector3(side * 0.046, 1.464, -0.166), new Vector3(0, 1.486, -0.173),
    ])
    hardware.push(new TubeGeometry(cord, 12, 0.009, 5, false))
  }
  const clasp = mergeGeometries(hardware)!
  for (const part of hardware) part.dispose()
  const trim = new MeshStandardMaterial({ color: '#987448', roughness: 0.45, metalness: 0.58 })
  return { hood, cloak, mantle, torso, belt, upperArm, forearm, gloves, thigh, shin, boots, face, clasp, trim }
}
