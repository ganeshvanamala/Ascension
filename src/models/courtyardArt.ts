import { IcosahedronGeometry, Quaternion, Vector3 } from 'three'
import { makeRandom } from '../utils/random'
import { brokenColumns, courtyardRocks, gateZ, ruins, sentinels, votiveSite } from '../world/courtyard'
import { pillar, sigil } from './architecture'
import { buildSentinel } from './figures'
import type { GeometryBatch } from './geometryBatch'

export function buildCourtyardArt(batch: GeometryBatch) {
  const random = makeRandom(945)
  for (const ruin of ruins) {
    const longitudinal = ruin.depth > ruin.width
    const span = longitudinal ? ruin.depth : ruin.width
    const breadth = longitudinal ? ruin.width : ruin.depth
    const pieces = Math.ceil(span / 1.22)
    const blockLength = span / pieces
    for (let course = 0; course < 5; course++) {
      for (let index = 0; index < pieces; index++) {
        const wear = random()
        if (course > 2 && wear < 0.18 + (course - 3) * 0.27) continue
        const offset = blockLength * (index + 0.5) - span / 2
        const y = (course + 0.5) * ruin.height / 5
        const size = blockLength - 0.025 - wear * 0.045
        batch.box(course === 0 ? 'dark' : wear > 0.78 ? 'weathered' : 'masonry',
          [ruin.x + (longitudinal ? 0 : offset), y, ruin.z + (longitudinal ? offset : 0)],
          [longitudinal ? breadth : size, ruin.height / 5 - 0.027, longitudinal ? size : breadth], 0.045 + wear * 0.055)
      }
    }
  }
  for (const column of brokenColumns) {
    pillar(batch, column.x, 0, column.z, column.height, column.radius)
    for (let cut = 0; cut < 3; cut++) {
      batch.add('weathered', new IcosahedronGeometry(1, 0), [column.x + (random() - 0.5) * column.radius,
        column.height + 0.17, column.z + (random() - 0.5) * column.radius], undefined, [0.25, 0.10 + random() * 0.18, 0.22])
    }
  }
  for (const rock of courtyardRocks) {
    const rotation = new Quaternion().setFromAxisAngle(new Vector3(0.12, 1, 0.17).normalize(), random() * 6.28)
    batch.add('terrain', new IcosahedronGeometry(1, 2), [rock.x, rock.scale * 0.29, rock.z], rotation, [rock.scale, rock.scale * 0.72, rock.scale * 0.9])
  }
  for (const { x, z, scale, base } of sentinels.slice(0, 2)) buildSentinel(batch, x, z, scale, base, true)
  const { x, z, width, depth } = votiveSite
  batch.box('dark', [x, 0.17, z], [width, 0.34, depth], 0.095)
  batch.box('weathered', [x, 0.62, z], [width - 0.24, 0.68, depth - 0.2], 0.086)
  batch.box('bevel', [x, 1.0, z], [width, 0.22, depth], 0.055)
  batch.box('masonry', [x - 0.12, 1.36, z - 0.39], [0.91, 0.73, 0.21], 0.102)
  sigil(batch, x - 0.12, 1.37, z - 0.265, 0.245)
  for (const side of [-1, 1]) {
    batch.ring('bronze', [x + 0.57 * side, 1.13, z + 0.27], 0.21, 0.037, 18, true)
  }

  for (const side of [-1, 1]) {
    batch.rod('weathered', [side * 7.65, 0.38, -5.78], [side * 7.65, 2.88, -11.17], 0.24, 0.28)
    const x = side * 5.57
    const front = gateZ + 0.63
    batch.box('soot', [x, 6.9, front], [0.99, 6.3, 0.13], 0.07)
    for (const offset of [-0.5, 0.5]) batch.box('bevel', [x + offset, 6.9, front + 0.14], [0.14, 6.49, 0.2], 0.027)
    for (const height of [3.67, 4.04, 9.77, 10.14]) batch.box('bronze', [x, height, front + 0.13], [1.22, 0.13, 0.16], 0.025)
    sigil(batch, x, 8.9, front + 0.22, 0.29)
    for (let mark = 0; mark < 13; mark++) {
      const height = 4.47 + mark * 0.29
      const left = x - 0.29 + (mark % 2) * 0.09
      batch.rod('gold', [left, height, front + 0.225], [left + 0.33, height + 0.08, front + 0.225], 0.016)
      batch.rod('bronze', [left + 0.17, height - 0.085, front + 0.23], [left + 0.21, height + 0.103, front + 0.23], 0.019)
    }
    for (let i = 0; i < 10; i++) {
      const z = i * 2.38 - 4.8
      const center = side * (10.7 + random() * 1.3)
      batch.box(i % 3 ? 'pavingDark' : 'weathered', [center, -0.018, z], [1.7 + random() * 0.9, 0.095, 1.6 + random() * 0.63], 0.022)
    }
  }
}
