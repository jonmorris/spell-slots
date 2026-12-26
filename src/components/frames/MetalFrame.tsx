import { rankIndex } from '../../game/config'
import { At, Line, outline, type Point } from './parts'

/** One metal per rank: iron, bronze, silver, gold. Each goes from the side facing the light to the side facing away. */
const TONES = [
  ['#aba5c2', '#867f9f', '#625b7b', '#454060'],
  ['#dba47d', '#b87d56', '#8b593c', '#61392a'],
  ['#e0dfee', '#b6b4cb', '#8785a2', '#5c5a78'],
  ['#f1d294', '#d6a757', '#a87a38', '#745225'],
]

type Place = { x?: number; y?: number; flipX?: boolean; flipY?: boolean }

/** A face of a bevelled piece. Its first two points are the outside edge, which decides how much light it gets. */
type Face = Point[]

/**
 * A bevelled piece. The light always comes from the top left, so a piece is turned over
 * by moving its points, never with a transform, which would turn its light over too.
 */
function Bevel({ faces, tones, x = 0, y = 0, flipX, flipY }: { faces: Face[]; tones: string[] } & Place) {
  return (
    <>
      {faces.map((face, i) => {
        const points = face.map(([px, py]): Point => [x + (flipX ? -px : px), y + (flipY ? -py : py)])
        const [[ax, ay], [bx, by]] = points
        const length = Math.hypot(bx - ax, by - ay) || 1
        let out: Point = [(by - ay) / length, (ax - bx) / length]
        const inside = points[points.length - 1]
        if (out[0] * (inside[0] - ax) + out[1] * (inside[1] - ay) > 0) out = [-out[0], -out[1]]
        const light = -0.45 * out[0] - 0.89 * out[1]
        const fill = tones[light > 0.6 ? 0 : light > 0 ? 1 : light > -0.6 ? 2 : 3]
        // The hairline in the same colour closes the seam between two faces.
        return <path key={i} d={outline(points)} fill={fill} stroke={fill} strokeWidth={0.3} strokeLinejoin="round" />
      })}
    </>
  )
}

/** A four-sided stud, longer one way than the other. */
const stud = (w: number, h: number): Face[] => [
  [[0, -h], [w, 0], [0, 0]], [[w, 0], [0, h], [0, 0]], [[0, h], [-w, 0], [0, 0]], [[-w, 0], [0, -h], [0, 0]],
]

/** A feather with a ridge down its middle, pointing along `angle`. */
function feather(length: number, angle: number, width: number, from: Point = [0, 0]): Face[] {
  const turn = (angle * Math.PI) / 180
  const at = (along: number, across: number): Point => [
    from[0] + along * Math.cos(turn) - across * Math.sin(turn),
    from[1] + along * Math.sin(turn) + across * Math.cos(turn),
  ]
  const [root, tip] = [at(0, 0), at(length, 0)]
  const side = (w: number): Face => [at(length * 0.25, w), at(length * 0.6, w * 0.85), tip, root]
  return [side(-width / 2), side(width / 2)]
}

const JEWEL = ['#b79bff', '#8f68ea', '#6b40cc', '#4a2a94']

function Jewel({ size, tones, ...place }: { size: number; tones: string[] } & Place) {
  return (
    <>
      <Bevel faces={stud(size * 1.55, size * 1.9)} tones={tones} {...place} />
      <Bevel faces={stud(size * 0.85, size * 1.1)} tones={JEWEL} {...place} />
    </>
  )
}

/** A bracket along both edges, `arm` long. Drawn for the top left. */
function bracket(arm: number): Face[] {
  const half: Face[] = [
    [[-3.5, -3.5], [9, -2.5], [10, 0], [1, 1]],
    [[9, -2.5], [arm, 0], [10, 0]],
    [[9, 3], [arm, 0], [10, 0]],
    [[5, 5], [9, 3], [10, 0], [1, 1]],
  ]
  return [...half, ...half.map((face) => face.map(([x, y]): Point => [y, x]))]
}

function Corner({ level, tones, ...flip }: { level: number; tones: string[] } & Place) {
  if (level < 2) return null
  const arm = level >= 17 ? 46 : level >= 11 ? 38 : level >= 7 ? 32 : level >= 5 ? 26 : level >= 3 ? 20 : 14
  const leaves = [
    ...(level >= 12 ? [...feather(15, 24, 4.5, [9, 3]), ...feather(15, 66, 4.5, [3, 9])] : []),
    ...(level >= 18 || level < 12 ? feather(level >= 18 ? 20 : 12, 45, 4.5, [4, 4]) : []),
  ]
  return (
    <>
      {level >= 7 ? <Bevel faces={leaves} tones={tones} {...flip} /> : null}
      <Bevel faces={bracket(arm)} tones={tones} {...flip} />
      {level >= 17 ? <Jewel size={3} tones={tones} {...flip} x={1} y={1} /> : null}
    </>
  )
}

/** The middle of the top edge. */
function Crest({ level, tones }: { level: number; tones: string[] }) {
  if (level < 6) return null
  const feathers = level >= 19 ? 4 : level >= 17 ? 3 : level >= 13 ? 2 : level >= 11 ? 1 : 0
  const longest = level >= 17 ? 38 : 28
  const wing = Array.from({ length: feathers }, (_, i) => feather(longest - i * 6, -9 - i * 14, 5.5, [4, -1 - i])).flat()
  return (
    <>
      <Bevel faces={wing} tones={tones} />
      <Bevel faces={wing} tones={tones} flipX />
      <Bevel faces={stud(level >= 17 ? 44 : level >= 11 ? 34 : level >= 8 ? 24 : 12, 3.5)} tones={tones} />
      {level >= 20 ? (
        <>
          <Bevel faces={feather(17, -68, 5, [3, -7])} tones={tones} />
          <Bevel faces={feather(17, -68, 5, [3, -7])} tones={tones} flipX />
          <Bevel faces={feather(24, -90, 6, [0, -6])} tones={tones} />
        </>
      ) : null}
      {level >= 11 ? <Jewel size={level >= 17 ? 5.5 : 4.5} tones={tones} y={-1} /> : <Bevel faces={stud(5, 6)} tones={tones} />}
    </>
  )
}

/** The middle of the bottom edge. */
function Pendant({ level, tones }: { level: number; tones: string[] }) {
  if (level < 10) return null
  const wing = feather(level >= 17 ? 28 : 22, 12, 5, [4, 1])
  return (
    <>
      {level >= 16 ? <><Bevel faces={wing} tones={tones} /><Bevel faces={wing} tones={tones} flipX /></> : null}
      <Bevel faces={stud(level >= 17 ? 34 : 24, 3.5)} tones={tones} />
      {level >= 15 ? <Jewel size={3.5} tones={tones} y={1} /> : <Bevel faces={stud(4.5, 5.5)} tones={tones} />}
    </>
  )
}

/** The middle of a side edge. */
function Side({ level, tones }: { level: number; tones: string[] }) {
  if (level < 9) return null
  return (
    <>
      <Bevel faces={stud(3.5, level >= 14 ? 26 : 15)} tones={tones} />
      {level >= 19 ? <Jewel size={3} tones={tones} /> : level >= 14 ? <Bevel faces={stud(4.5, 6)} tones={tones} /> : null}
    </>
  )
}

/** The moulding round the card: a ridge, so each side has a lit face and one in shade. */
function Moulding({ width, radius, tones }: { width: number; radius: number; tones: string[] }) {
  const [light, mid, shade, dark] = tones
  return (
    <>
      <div style={{ border: `${width}px solid`, borderColor: `${light} ${shade} ${dark} ${mid}`, borderRadius: radius }} />
      <div style={{ inset: width, border: `${width}px solid`, borderColor: `${dark} ${mid} ${light} ${shade}`, borderRadius: radius - width }} />
    </>
  )
}

/** A bevelled frame around the card. Each rank is a new metal, and every level adds or grows a part. */
export function MetalFrame({ level }: { level: number }) {
  const rank = rankIndex(level)
  const tones = TONES[rank]
  const width = [1, 1.5, 1.5, 2][rank]
  // The other parts sit on the ridge, which is one face's width in.
  const size = `calc(100% - ${2 * width}px)`
  return (
    <>
      <Moulding width={width} radius={12} tones={tones} />
      <svg className="frame-edge" style={{ inset: width, width: size, height: size }}>
        {level >= 4 ? <Line inset={6} radius={5} stroke={tones[2]} width={0.75} /> : null}
        <At x="0" y="50%"><Side level={level} tones={tones} /></At>
        <At x="100%" y="50%"><Side level={level} tones={tones} /></At>
        <At x="0" y="0"><Corner level={level} tones={tones} /></At>
        <At x="100%" y="0"><Corner level={level} tones={tones} flipX /></At>
        <At x="0" y="100%"><Corner level={level} tones={tones} flipY /></At>
        <At x="100%" y="100%"><Corner level={level} tones={tones} flipX flipY /></At>
        <At x="50%" y="100%"><Pendant level={level} tones={tones} /></At>
        <At x="50%" y="0"><Crest level={level} tones={tones} /></At>
      </svg>
    </>
  )
}

/** Each rank's shield, as its right half from top to bottom. */
const SHIELDS: Point[][] = [
  [[0, -25], [21, -12.5], [21, 12.5], [0, 25]],
  [[0, -25], [21, -20], [21, 4], [13, 18], [0, 28]],
  [[0, -25], [19, -20], [19, 4], [12, 18], [0, 28]],
  [[0, -33], [8, -22], [19, -24], [19, 4], [12, 19], [0, 31]],
]

/** The same shape, this far in from its edge. */
function inset(points: Point[], by: number) {
  const edges = points.map(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length]
    const length = Math.hypot(bx - ax, by - ay)
    return { along: [(bx - ax) / length, (by - ay) / length], from: [ax, ay] }
  })
  return points.map(([x, y], i): Point => {
    const [ax, ay] = edges[(i + points.length - 1) % points.length].along
    const [bx, by2] = edges[i].along
    // Where the two edges meet once each has moved in.
    const reach = by / (1 + ax * bx + ay * by2)
    return [x + reach * (-ay - by2), y + reach * (ax + bx)]
  })
}

/** A plain shield around the level. Each rank has its own shape: a plate, a shield, then one with wings, then a crowned one with fuller wings. */
export function MetalBadge({ level }: { level: number }) {
  const rank = rankIndex(level)
  const tones = TONES[rank]
  const half = SHIELDS[rank]
  const outer = [...half, ...half.slice(1, -1).map(([x, y]): Point => [-x, y]).reverse()]
  const inner = inset(outer, 3.5)
  const rim = outer.map((point, i): Face => [point, outer[(i + 1) % outer.length], inner[(i + 1) % outer.length], inner[i]])
  const wing = [
    rank === 3 ? feather(23, -58, 7, [16, -14]) : [],
    rank >= 2 ? feather(20, -36, 7, [17, -9]) : [],
    rank >= 2 ? feather(17, -14, 7, [17, -2]) : [],
  ].flat()
  return (
    <>
      <Bevel faces={wing} tones={tones} />
      <Bevel faces={wing} tones={tones} flipX />
      <path d={outline(outer)} fill="var(--violet-deep)" />
      <Bevel faces={rim} tones={tones} />
    </>
  )
}
