import { makeRandom } from '../utils/random.ts'

const random = makeRandom(9833)
export const mountains: { x: number; z: number; width: number; height: number; seed: number; distant: boolean }[] = []
export const terrainRocks: { x: number; z: number; scale: number; angle: number; worn: boolean }[] = []

for (let index = -6; index <= 6; index++) {
  mountains.push({ x: index * 17 + (random() - 0.5) * 18, z: -106 - random() * 22, width: 20 + random() * 19, height: 26 + random() * 29, seed: 320 + index, distant: true })
}
for (const side of [-1, 1]) {
  for (let index = 0; index < 6; index++) {
    mountains.push({ x: side * (24.5 + index * 9.5), z: -43 + index * 1.8, width: 12 + random() * 12, height: 12 + random() * 28, seed: 629 + side * 21 + index, distant: false })
  }
  for (let index = 0; index < 18; index++) {
    terrainRocks.push({ x: side * (11.5 + random() * 21), z: -7 + random() * 52, scale: 0.25 + random() ** 2 * 2.7, angle: random() * Math.PI, worn: index % 4 === 0 })
  }
  for (const [distance, width] of [[21, 16], [31, 11]]) {
    mountains.push({ x: side * (distance + 7), z: 7 + distance * 0.23, width, height: width * 0.81, seed: 802 + side * distance, distant: false })
  }
}
