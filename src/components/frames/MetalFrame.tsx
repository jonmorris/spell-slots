import { rankIndex } from '../../game/config'
import { At, Corners, Line, Sides, both, flipped, outline, type Point } from './parts'

/** The lit side, the shaded side and the edge of a metal. */
type Metal = { light: string; shade: string; edge: string }

/** One metal per rank: iron, bronze, silver, gold. */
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

function cornerPlate(level: number): Point[] | null {
  if (level >= 17) return [[-17, -17], [-5, -12], [14, -11], [22, -16], [30, -9], [50, -6], [60, 0], [44, 5], [24, 6], [16, 12], [10, 10]]
  if (level >= 11) return [[-13, -13], [-3, -9], [12, -9], [19, -13], [26, -7], [42, -4], [48, 0], [34, 5], [18, 6], [8, 8]]
  if (level >= 7) return [[-9, -9], [8, -7], [14, -9], [34, -4], [38, 0], [20, 5], [5, 5]]
  if (level >= 5) return [[-9, -9], [8, -7], [14, -9], [26, -4], [30, 0], [20, 5], [5, 5]]
  if (level >= 4) return [[-6, -6], [16, -5], [22, 0], [16, 4], [4, 4]]
  if (level >= 2) return [[-4, -4], [12, -4], [12, 3], [3, 3]]
  return null
}

/** Drawn for the top left. The others are the same corner turned over. */
function Corner({ level, metal }: { level: number; metal: Metal }) {
  const plate = cornerPlate(level)
  const long = level >= 19 ? 48 : 38
  const thorn = level >= 17 ? 24 : 18
  const rivets: [number, number, number][] =
    level >= 12 ? [] : level >= 6 ? [[22, -1, 1.7], [-1, 22, 1.7], [0, 0, 2.4]] : level === 3 || level === 4 ? [[1, 1, 1.8]] : []
  return (
    <>
      {level >= 17 ? (
        <>
          <Blade x={6} y={-4} length={long} angle={-7} width={8} metal={metal} />
          <Blade x={-4} y={6} length={long} angle={97} width={-8} metal={metal} />
        </>
      ) : null}
      {level >= 13 ? (
        <>
          <Blade x={-3} y={-3} length={thorn} angle={-112} width={6} metal={metal} />
          <Blade x={-3} y={-3} length={thorn} angle={202} width={-6} metal={metal} />
        </>
      ) : null}
      {plate ? <Mirrored half={plate} across="corner" metal={metal} /> : null}
      {rivets.map(([x, y, r]) => <circle key={`${x} ${y}`} cx={x} cy={y} r={r} fill={metal.edge} />)}
      {level >= 17 ? <Gem x={1} y={1} width={7} height={8} metal={metal} /> : level >= 12 ? <Gem width={5} height={6} metal={metal} /> : null}
    </>
  )
}

/** How many feathers each wing has, and how long the longest is. */
function wings(level: number): [number, number] {
  if (level >= 20) return [6, 92]
  if (level >= 19) return [5, 78]
  if (level >= 18) return [4, 70]
  if (level >= 17) return [3, 60]
  if (level >= 16) return [3, 56]
  if (level >= 14) return [3, 44]
  return [0, 0]
}

/** The middle of the top edge. */
function Crest({ level, metal }: { level: number; metal: Metal }) {
  const [feathers, length] = wings(level)
  const wing = Array.from({ length: feathers }, (_, i) => (
    <Blade key={i} x={6 + i * 2} y={-3 + i * 1.5} length={length * (1 - i * 0.14)} angle={-34 + i * 13} width={9} metal={metal} />
  ))
  return (
    <>
      {wing}
      {flipped(wing)}
      {level >= 17 ? (
        <>
          <Mirrored half={[[0, -34], [6, -20], [15, -22], [20, -8], [30, -4], [18, 6], [8, 9], [0, 20]]} across="middle" metal={metal} />
          <Gem y={-5} width={8} height={11} metal={metal} />
        </>
      ) : level >= 11 ? (
        <>
          <Mirrored half={[[0, -24], [7, -12], [15, -14], [20, -4], [32, 0], [17, 6], [7, 8], [0, 15]]} across="middle" metal={metal} />
          <Gem y={-2} width={6} height={8} metal={metal} />
        </>
      ) : level >= 8 ? (
        <>
          <Mirrored half={[[0, -15], [7, -8], [14, -9], [26, 0], [13, 5], [0, 11]]} across="middle" metal={metal} />
          <Gem y={-1} width={4.5} height={6} metal={metal} />
        </>
      ) : level >= 6 ? (
        <Mirrored half={[[0, -9], [9, -6], [18, 0], [9, 5], [0, 8]]} across="middle" metal={metal} />
      ) : null}
      {level >= 20 ? (
        <>
          <Mirrored half={[[0, -56], [5, -34], [12, -44], [13, -26], [24, -30], [18, -14], [9, -16], [0, -22]]} across="middle" metal={metal} />
          <Gem y={-30} width={3.5} height={5} metal={metal} />
        </>
      ) : null}
    </>
  )
}

/** The middle of the bottom edge. */
function Pendant({ level, metal }: { level: number; metal: Metal }) {
  if (level < 10) return null
  const wing = (
    <>
      {level >= 16 ? <Blade x={8} y={2} length={level >= 17 ? 46 : 34} angle={12} width={-7} metal={metal} /> : null}
      {level >= 18 ? <Blade x={8} y={4} length={32} angle={30} width={-7} metal={metal} /> : null}
    </>
  )
  return (
    <>
      {wing}
      {flipped(wing)}
      <Mirrored
        half={level >= 17 ? [[0, -14], [10, -7], [22, -5], [30, 0], [16, 8], [7, 9], [0, 24]] : [[0, -9], [10, -5], [22, 0], [10, 6], [0, 14]]}
        across="middle"
        metal={metal}
      />
      {level >= 15 ? <Gem y={2} width={5} height={7} metal={metal} /> : null}
    </>
  )
}

/** The middle of the left edge. */
function Side({ level, metal }: { level: number; metal: Metal }) {
  if (level < 9) return null
  return (
    <>
      <Mirrored half={level >= 15 ? [[-3, -26], [6, -12], [6, 0], [-13, 0], [-7, -10]] : [[0, -16], [5, 0], [-6, 0]]} across="side" metal={metal} />
      {level >= 19 ? <Gem x={-2} width={4.5} height={7} metal={metal} /> : null}
    </>
  )
}

/** A frame around the card. Each rank is a new metal, and every level adds or grows a part. */
export function MetalFrame({ level }: { level: number }) {
  const rank = rankIndex(level)
  const metal = METALS[rank]
  const band = [2.5, 5, 6.5, 8][rank] + (level === 4 ? 1 : 0)
  const radius = rank ? 10 : 14

  return (
    <svg className="frame-edge">
      <Line inset={0} radius={radius} stroke={metal.edge} width={band + (rank ? 3 : 1)} />
      <Line inset={0} radius={radius} stroke={metal.shade} width={band} />
      {rank ? (
        <>
          <Line inset={1 - band / 2} radius={11} stroke={metal.light} width={1.25} />
          <Line inset={band / 2 + 1.2} radius={6} stroke={metal.edge} width={1} />
        </>
      ) : null}
      {level >= 9 ? <Line inset={band / 2 + 5} radius={5} stroke={metal.shade} width={1} /> : null}
      <Sides><Side level={level} metal={metal} /></Sides>
      <Corners><Corner level={level} metal={metal} /></Corners>
      <At x="50%" y="100%"><Pendant level={level} metal={metal} /></At>
      <At x="50%" y="0"><g transform="scale(0.68)"><Crest level={level} metal={metal} /></g></At>
    </svg>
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
