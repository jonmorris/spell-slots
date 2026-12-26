import { rankIndex } from '../../game/config'
import { At, Line, both, outline, type Point } from './parts'

/** The lit side, the shaded side and the edge of a metal. */
type Metal = { light: string; shade: string; edge: string }

/** One metal per rank, for the crest at the top of the app: iron, bronze, silver, gold. */
const METALS: Metal[] = [
  { light: '#a79fc6', shade: '#746b96', edge: '#453d61' },
  { light: '#e9b184', shade: '#b9774a', edge: '#74432a' },
  { light: '#eceafa', shade: '#a9a6c9', edge: '#67638a' },
  { light: '#ffe4ae', shade: '#eeb552', edge: '#9c6a28' },
]
const FACETS = ['#b79bff', '#7c4fe0', '#54309f', '#6b40cc', '#9a75f0', '#d8c9ff']

function Shape({ points, fill }: { points: Point[]; fill: string }) {
  return <path d={outline(points)} fill={fill} className="frame-shape" />
}

/** Draws one half and its mirror image, one lit and one in shade. */
function Mirrored({ half, across, metal }: { half: Point[]; across: 'middle' | 'corner' | 'side'; metal: Metal }) {
  const other = half.map(([x, y]): Point => (across === 'middle' ? [-x, y] : across === 'corner' ? [y, x] : [x, -y]))
  const [first, second] = across === 'middle' ? [metal.shade, metal.light] : [metal.light, metal.shade]
  return (
    <>
      <Shape points={half} fill={first} />
      <Shape points={other} fill={second} />
    </>
  )
}

/** A feather or a thorn, pointing along `angle`. A negative width bends it the other way. */
function Blade({ x, y, length, angle, width, metal }: { x: number; y: number; length: number; angle: number; width: number; metal: Metal }) {
  const tip = `${length} ${-width * 0.7}`
  const side = (bend: number) => `M0 0Q${length / 2} ${bend} ${tip}Q${length / 2} 0 0 0Z`
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path d={side(width < 0 ? -width : -width * 1.3)} fill={metal.light} className="frame-shape" />
      <path d={side(width < 0 ? width * 1.3 : width)} fill={metal.shade} className="frame-shape" />
    </g>
  )
}

function Gem({ x = 0, y = 0, width, height, metal }: { x?: number; y?: number; width: number; height: number; metal: Metal }) {
  const ring = (w: number, h: number): Point[] => [[0, -h], [w, -h * 0.35], [w, h * 0.35], [0, h], [-w, h * 0.35], [-w, -h * 0.35]]
  const points = ring(width, height)
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={outline(ring(width * 1.3, height * 1.25))} fill={metal.edge} />
      {points.map((point, i) => (
        <path key={i} d={outline([[0, 0], point, points[(i + 1) % 6]])} fill={FACETS[i]} />
      ))}
      <path d={outline([[0, -height * 0.45], [width * 0.45, 0], [0, height * 0.45], [-width * 0.45, 0]])} fill="#a688f5" />
    </g>
  )
}

/** What the card's frame is made of, from the side facing the light to the side facing away. */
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

/** Each rank's shield, as its right half. */
const SHIELDS: Point[][] = [
  [[0, -24], [20, -13], [20, 13], [0, 24]],
  [[0, -23], [10, -28], [24, -23], [23, 4], [14, 20], [0, 31]],
  [[0, -33], [6, -25], [17, -28], [24, -19], [21, 3], [14, 17], [0, 31]],
  [[0, -28], [9, -23], [19, -27], [24, -16], [20, -1], [23, 8], [14, 19], [0, 34]],
]

const shrink = (points: Point[], by: number) => points.map(([x, y]): Point => [x * by, y * by])

/** A shield around the level: iron, then bronze, then winged silver, then gold with a full spread of wings. */
export function MetalBadge({ level }: { level: number }) {
  const rank = rankIndex(level)
  const metal = METALS[rank]
  const shield = SHIELDS[rank]
  // Counts up from 0 within the rank.
  const step = level - [1, 5, 11, 17][rank]
  const feathers = rank === 3 ? 5 : rank === 2 ? (step >= 4 ? 4 : 3) : 0
  const wing = Array.from({ length: feathers }, (_, i) => (
    <Blade
      key={i}
      x={rank === 3 ? 14 : 15}
      y={rank === 3 ? i * 2 - 3 : i * 3 - 5}
      length={rank === 3 ? [step >= 1 ? 36 : 32, 29, 25, 23, 21][i] : (step >= 1 ? 25 : 22) - i * 2}
      angle={rank === 3 ? -60 + i * 18 : -44 + i * 17}
      width={8}
      metal={metal}
    />
  ))
  const field = shrink(shield, rank ? 0.78 : 0.8)
  return (
    <>
      {both(wing)}
      {rank === 0 && step >= 3 ? both(<Blade x={16} y={0} length={14} angle={0} width={5} metal={metal} />) : null}
      {rank === 1 && step >= 4 ? both(<Blade x={18} y={-8} length={18} angle={-32} width={6} metal={metal} />) : null}
      {rank === 1 && step >= 5 ? both(<Blade x={12} y={12} length={19} angle={22} width={6} metal={metal} />) : null}
      {rank === 2 && step >= 3 ? both(<Blade x={10} y={14} length={20} angle={32} width={-5} metal={metal} />) : null}
      {rank === 3 ? both(<Blade x={8} y={18} length={22} angle={38} width={-6} metal={metal} />) : null}
      <Mirrored half={shield} across="middle" metal={metal} />
      <path d={outline([...field, ...field.map(([x, y]): Point => [-x, y]).reverse()])} fill="var(--violet-deep)" stroke={metal.edge} strokeWidth={1} />
      {rank === 0 && step >= 1 ? both([-12, 12].map((y) => <circle key={y} cx={17.6} cy={y} r={1.5} fill={metal.edge} />)) : null}
      {rank === 0 && step >= 2 ? (
        <>
          <Mirrored half={[[0, -31], [5, -22], [0, -17]]} across="middle" metal={metal} />
          <Mirrored half={[[0, 31], [5, 22], [0, 17]]} across="middle" metal={metal} />
        </>
      ) : null}
      {rank === 1 && step >= 1 ? both(<><circle cx={21} cy={-19} r={1.5} fill={metal.edge} /><circle cx={20} cy={2} r={1.5} fill={metal.edge} /></>) : null}
      {rank === 1 && step >= 2 ? <Mirrored half={[[0, -35], [6, -26], [11, -25], [0, -16]]} across="middle" metal={metal} /> : null}
      {rank === 1 && step >= 3 ? <Gem y={-24} width={3.5} height={5} metal={metal} /> : null}
      {rank === 2 && step >= 2 ? <Gem y={-23} width={3.5} height={5} metal={metal} /> : null}
      {rank === 2 && step >= 5 ? <Gem y={24} width={3} height={4} metal={metal} /> : null}
      {rank === 3 ? (
        <>
          {step >= 3 ? <Mirrored half={[[0, -40], [4, -31], [10, -36], [12, -25], [5, -20], [0, -17]]} across="middle" metal={metal} /> : <Mirrored half={[[0, -36], [6, -27], [11, -24], [0, -16]]} across="middle" metal={metal} />}
          <Gem y={-24} width={4} height={5.5} metal={metal} />
          {step >= 2 ? <Gem y={26} width={3.5} height={4.5} metal={metal} /> : null}
        </>
      ) : null}
    </>
  )
}
