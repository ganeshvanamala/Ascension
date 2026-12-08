import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, MeshStandardMaterial,
  RepeatWrapping, RGBAFormat, SRGBColorSpace,
} from 'three'
import { makeRandom } from '../utils/random'

function noiseField(frequency: number, random: () => number) {
  const lattice = Float32Array.from({ length: frequency ** 2 }, random)
  const sample = (x: number, y: number) => lattice[
    ((y % frequency + frequency) % frequency) * frequency + (x % frequency + frequency) % frequency
  ]
  return (u: number, v: number) => {
    const x = u * frequency, y = v * frequency
    const ix = Math.floor(x), iy = Math.floor(y)
    const dx = x - ix, dy = y - iy
    const a = dx * dx * (3 - 2 * dx), b = dy * dy * (3 - 2 * dy)
    const top = sample(ix, iy) * (1 - a) + sample(ix + 1, iy) * a
    const bottom = sample(ix, iy + 1) * (1 - a) + sample(ix + 1, iy + 1) * a
    return top * (1 - b) + bottom * b
  }
}

function tiledTexture(pixels: Uint8Array, size: number, color = false) {
  const texture = new DataTexture(pixels, size, size, RGBAFormat)
  if (color) texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

function stoneTextures() {
  const size = 256
  const pigment = new Uint8Array(size * size * 4)
  const height = new Uint8Array(pigment.length)
  const random = makeRandom(45052)
  const bedding = noiseField(6, random)
  const calcite = noiseField(13, random)
  const erosion = noiseField(28, random)
  const grain = noiseField(74, random)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size
      const clouds = bedding(u, v)
      const seam = Math.abs(Math.sin((v * 3 + u + 0.39 * clouds + 0.095 * calcite(u, v)) * Math.PI))
      const mineral = Math.max(0, 1 - seam * 7) ** 2 * (0.25 + 0.75 * erosion(u, v))
      const pore = Math.max(0, grain(u, v) - 0.7) * 3
      const value = 172 + 58 * clouds + 16 * calcite(u, v) + 26 * mineral - 19 * pore
      const relief = 126 + 42 * erosion(u, v) + 22 * mineral - 52 * pore
      const i = (y * size + x) * 4
      pigment.set([value + 3, value, value - 5, 255], i)
      height.set([relief, relief, relief, 255], i)
    }
  }
  return { pigment: tiledTexture(pigment, size, true), height: tiledTexture(height, size) }
}

export function createClothWeave() {
  const size = 128
  const bytes = new Uint8Array(size * size * 4)
  const random = makeRandom(12731)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const warp = Math.sin(x * Math.PI / 2), weft = Math.sin(y * Math.PI / 2)
    const strand = ((x >> 2) + (y >> 2)) % 2 ? warp : weft
    const value = 189 + 32 * strand + (random() - 0.5) * 17
    bytes.set([value, value, value, 255], (y * size + x) * 4)
  }
  const texture = tiledTexture(bytes, size)
  texture.repeat.set(3, 3)
  return texture
}

export function createPalaceMaterials() {
  const { pigment, height } = stoneTextures()
  const weave = createClothWeave()
  const stone = (color: string, roughness = 0.86, bumpScale = 0.085) =>
    new MeshStandardMaterial({ color, map: pigment, bumpMap: height, bumpScale, roughness })
  const bronze = (color: string, roughness = 0.39) => new MeshStandardMaterial({
    color, metalness: 0.56, roughness, map: pigment, bumpMap: height, bumpScale: 0.018,
  })
  const cloth = (color: string) =>
    new MeshStandardMaterial({ color, roughness: 0.92, bumpMap: weave, bumpScale: 0.035, map: weave })
  const materials = {
    masonry: stone('#77716c'), bevel: stone('#b1a18a', 0.65), dark: stone('#36343c'), weathered: stone('#8a7a66'),
    paving: stone('#68676b', 0.68), pavingLight: stone('#938575', 0.56), pavingDark: stone('#494852', 0.63),
    basalt: stone('#343b41', 0.43, 0.065), jade: stone('#375352', 0.45, 0.046),
    bronze: bronze('#987453'), gold: bronze('#d9ae63', 0.32), soot: stone('#202129'),
    terrain: stone('#3e414c', 0.97, 0.16), distant: new MeshStandardMaterial({ color: '#747c95', roughness: 1 }),
    statue: stone('#888386'), statueTrim: stone('#b39c82', 0.68),
    ember: new MeshBasicMaterial({ color: '#ffb65d', toneMapped: false }),
    glow: new MeshBasicMaterial({ color: '#ffe2a3', toneMapped: false }),
    sageIvory: cloth('#e5d6b7'), sageLining: cloth('#9a7656'), sageSilver: stone('#d5ceba', 0.88, 0.009),
    sageSkin: stone('#b5846d', 0.76, 0.006), sageLeather: cloth('#5b3827'), sageGold: bronze('#edbd70'),
    banner: cloth('#672b30'),
    cedar: stone('#484944'), foliage: stone('#4d6052', 1, 0.042),
  }
  return {
    materials,
    dispose: () => {
      pigment.dispose()
      height.dispose()
      weave.dispose()
      Object.values(materials).forEach((material) => material.dispose())
    },
  }
}

export type PalaceMaterial = keyof ReturnType<typeof createPalaceMaterials>['materials']
