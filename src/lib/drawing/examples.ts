import type { Point } from '../geometry.ts'
import {
  anyOf,
  aroundMiddle,
  blob,
  line,
  mirrored,
  oval,
  polygon,
  steps,
  type Region,
} from './region.ts'

/** A ready-made drawing, for the "try one" buttons. */
export interface Example {
  name: string
  region: Region
  /**
   * The place to show first. The closest outline isn't always the best to look at: some places are hidden by
   * trees or have been rebuilt. These were picked by looking at the photos.
   */
  place?: string
}

const TURN = 2 * Math.PI

const starCorners: Point[] = Array.from({ length: 10 }, (_, i) => {
  const radius = i % 2 ? 62 : 150
  return [200 + radius * Math.sin((i * TURN) / 10), 200 - radius * Math.cos((i * TURN) / 10)]
})

const heartEdge = steps(200, (t): Point => {
  const a = t * TURN
  const height = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)
  return [200 + 144 * Math.sin(a) ** 3, 190 - 9 * height]
})

const spiralLine = steps(140, (t): Point => {
  const angle = t * 2.1 * TURN
  const radius = 8 + 145 * t
  return [200 + radius * Math.cos(angle), 200 + radius * Math.sin(angle)]
})

const horseshoeLine = steps(50, (t): Point => {
  const angle = (0.62 + 1.76 * t) * Math.PI
  return [200 + 108 * Math.cos(angle), 195 + 125 * Math.sin(angle)]
})

const questionMarkHook = steps(40, (t): Point => {
  const angle = (1.05 + 1.35 * t) * Math.PI
  return [195 + 82 * Math.cos(angle), 135 + 78 * Math.sin(angle)]
})

const propellerBlades = [0, 1, 2].map((i) => {
  const angle = (i * TURN) / 3
  const tip: Point = [200 + 145 * Math.sin(angle), 200 - 145 * Math.cos(angle)]
  return line([[200, 200], tip], 62)
})

/** In the order of the buttons. Before adding one, check on the photo that its closest place looks right. */
// (Kept away from the formatter: corner lists are easier to read as rows of pairs.)
// prettier-ignore
export const EXAMPLES: Example[] = [
  { name: 'Star', region: polygon(starCorners) },
  {
    name: 'Mouse',
    region: anyOf(oval(200, 240, 98), mirrored(oval(100, 130, 60))),
  },
  {
    name: 'Hand',
    region: anyOf(
      blob([[130, 220], [200, 200], [270, 220], [272, 300], [240, 360], [160, 360], [130, 300]]),
      line([[150, 240], [122, 100]], 34),
      line([[185, 220], [178, 60]], 34),
      line([[220, 220], [234, 68]], 34),
      line([[252, 240], [286, 110]], 32),
      line([[145, 315], [60, 235]], 38),
    ),
  },
  { name: 'Spiral', region: line(spiralLine, 32), place: 'way/1429646599' },
  {
    name: 'Butterfly',
    region: anyOf(
      mirrored(anyOf(oval(120, 135, 82, 72), oval(142, 265, 60, 62))),
      oval(200, 200, 18, 115),
    ),
    place: 'way/1220672872',
  },
  {
    name: 'Turtle',
    region: anyOf(
      oval(200, 200, 105, 82),
      oval(325, 200, 34, 27),
      oval(130, 112, 30, 38),
      oval(272, 112, 30, 38),
      oval(130, 288, 30, 38),
      oval(272, 288, 30, 38),
      polygon([[105, 185], [60, 200], [105, 215]]),
    ),
  },
  {
    name: 'Cat',
    region: anyOf(
      oval(200, 220, 110),
      polygon([[100, 190], [105, 70], [190, 120]]),
      polygon([[300, 190], [295, 70], [210, 120]]),
    ),
    place: 'way/380734740',
  },
  { name: 'Heart', region: polygon(heartEdge) },
  {
    name: 'Moon',
    region: (x, y) => oval(200, 200, 140)(x, y) && !oval(260, 180, 120)(x, y),
  },
  {
    name: 'Guitar',
    region: anyOf(oval(130, 270, 70), oval(195, 205, 50), line([[195, 205], [350, 50]], 24)),
  },
  {
    name: 'Light bulb',
    region: anyOf(
      oval(200, 150, 105),
      polygon([[145, 225], [255, 225], [238, 340], [162, 340]]),
    ),
  },
  {
    name: 'Cog',
    region: aroundMiddle((angle) => (((angle * 8) / TURN + 0.25) % 1 < 0.5 ? 150 : 110)),
  },
  {
    name: 'Pizza',
    region: (x, y) => {
      const inMissingSlice = x > 190 && Math.abs(y - 200) < (x - 190) * 0.62
      return oval(200, 200, 145)(x, y) && !inMissingSlice
    },
    place: 'way/732358299',
  },
  {
    name: 'Gingerbread man',
    region: anyOf(
      oval(200, 90, 54),
      line([[200, 140], [200, 235]], 95),
      line([[85, 180], [315, 180]], 52),
      mirrored(line([[185, 235], [125, 340]], 56)),
    ),
  },
  {
    name: 'Question mark',
    region: anyOf(line(questionMarkHook, 46), line([[218, 207], [195, 250], [195, 330]], 46)),
  },
  {
    name: 'Chess rook',
    region: polygon([
      [95, 50], [135, 50], [135, 85], [175, 85], [175, 50], [225, 50], [225, 85], [265, 85],
      [265, 50], [305, 50], [305, 135], [265, 165], [275, 290], [320, 315], [320, 355], [80, 355],
      [80, 315], [125, 290], [135, 165], [95, 135],
    ]),
    place: 'way/261539432',
  },
  {
    name: 'Mushroom',
    region: anyOf(
      (x, y) => y <= 200 && oval(200, 200, 140, 120)(x, y),
      polygon([[165, 195], [235, 195], [250, 330], [150, 330]]),
    ),
  },
  { name: 'Flower', region: aroundMiddle((angle) => 105 + 42 * Math.cos(5 * angle)) },
  {
    name: 'Clover',
    region: anyOf(
      oval(200, 115, 62),
      oval(125, 205, 62),
      oval(275, 205, 62),
      line([[200, 180], [210, 280], [235, 350]], 24),
      oval(200, 185, 40),
    ),
  },
  {
    name: 'Plane',
    region: anyOf(
      line([[60, 200], [345, 200]], 42),
      polygon([[170, 200], [225, 200], [160, 50], [120, 50]]),
      polygon([[170, 200], [225, 200], [160, 350], [120, 350]]),
      polygon([[60, 200], [100, 200], [75, 130], [45, 130]]),
      polygon([[60, 200], [100, 200], [75, 270], [45, 270]]),
    ),
  },
  { name: 'Propeller', region: anyOf(...propellerBlades) },
  {
    name: 'Key',
    region: anyOf(
      oval(110, 200, 65),
      line([[150, 200], [350, 200]], 30),
      polygon([[300, 200], [325, 200], [325, 260], [300, 260]]),
      polygon([[335, 200], [362, 200], [362, 250], [335, 250]]),
    ),
  },
  {
    name: 'Sword',
    region: anyOf(
      polygon([[200, 15], [222, 50], [222, 265], [178, 265], [178, 50]]),
      line([[125, 272], [275, 272]], 28),
      line([[200, 280], [200, 365]], 28),
      oval(200, 368, 22),
    ),
  },
  {
    name: 'Bone',
    region: anyOf(
      line([[115, 200], [285, 200]], 52),
      mirrored(anyOf(oval(92, 163, 40), oval(92, 237, 40))),
    ),
  },
  { name: 'Horseshoe', region: line(horseshoeLine, 48) },
  {
    name: 'Boot',
    region: polygon([
      [130, 50], [240, 50], [240, 220], [330, 260], [352, 300], [352, 345], [210, 345], [195, 325],
      [185, 345], [130, 345],
    ]),
  },
  {
    name: 'Fish',
    region: anyOf(oval(180, 200, 110, 60), polygon([[270, 200], [350, 140], [350, 260]])),
  },
  {
    name: 'Tooth',
    region: blob([
      [105, 85], [200, 105], [295, 85], [315, 170], [275, 335], [240, 325], [200, 225], [160, 325],
      [125, 335], [85, 170],
    ]),
    place: 'way/817959111',
  },
  {
    name: 'Ice cream',
    region: anyOf(oval(200, 130, 88), polygon([[118, 160], [282, 160], [200, 370]])),
    place: 'way/680075819',
  },
  {
    name: 'T-shirt',
    region: polygon([
      [130, 65], [165, 65], [200, 92], [235, 65], [270, 65], [375, 140], [332, 205], [285, 175],
      [285, 345], [115, 345], [115, 175], [68, 205], [25, 140],
    ]),
    place: 'way/465903066',
  },
]

export const findExample = (name: string | null): Example | undefined =>
  EXAMPLES.find((example) => example.name === name)
