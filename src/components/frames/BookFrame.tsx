import { rankIndex } from '../../game/config'
import { AroundNumber, At, Corners, Crown, Diamond, SOFT_GOLD, Line, Sides, Star, both } from './parts'

const NOTCH = 11

function Leaf({ x, y, length, angle, width, fill }: { x: number; y: number; length: number; angle: number; width: number; fill: string }) {
  const middle = length * 0.45
  return <path transform={`translate(${x} ${y}) rotate(${angle})`} d={`M0 0Q${middle} ${-width} ${length} 0Q${middle} ${width} 0 0Z`} fill={fill} />
}

/** A curl that winds in from its outside edge. */
function curl(x: number, y: number, radius: number, start: number, turns: number) {
  const steps = 30
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    const r = radius + (1.1 - radius) * Math.pow(t, 0.8)
    const angle = start + t * turns * 2 * Math.PI
    return `${i ? 'L' : 'M'}${(x + r * Math.cos(angle)).toFixed(2)} ${(y + r * Math.sin(angle)).toFixed(2)}`
  }).join('')
}

/** A line all the way round that steps in at the corners. */
function NotchedLine({ inset, color, width }: { inset: number; color: string; width: number }) {
  const start = inset + NOTCH
  const long = `calc(100% - ${2 * start}px)`
  const bar = (key: string, style: object, x: string | number, y: string | number, transform?: string) => (
    <rect key={key} x={x} y={y} fill={color} style={style} transform={transform} />
  )
  return (
    <>
      {bar('top', { width: long, height: width }, start, inset - width / 2)}
      {bar('bottom', { width: long, height: width }, start, '100%', `translate(0 ${-inset - width / 2})`)}
      {bar('left', { width, height: long }, inset - width / 2, start)}
      {bar('right', { width, height: long }, '100%', start, `translate(${-inset - width / 2} 0)`)}
      <Corners>
        <path d={`M${start} ${inset}A${NOTCH} ${NOTCH} 0 0 1 ${inset} ${start}`} fill="none" stroke={color} strokeWidth={width} />
      </Corners>
    </>
  )
}

/** Drawn from where the lines meet, `at` in from both edges. */
function Corner({ level, color, inset }: { level: number; color: string; inset: number }) {
  const at = inset + 13
  const dot = inset + (level >= 4 ? 2 : 6)
  const stroke = { fill: 'none', stroke: color, strokeWidth: 1.1, strokeLinecap: 'round' } as const
  return (
    <>
      <circle cx={dot} cy={dot} r={level >= 11 ? 2.5 : 2} fill={color} />
      <g transform={`translate(${at} ${at})`}>
        {level >= 5 ? <Leaf x={-2} y={-2} length={19} angle={45} width={5} fill={color} /> : null}
        {level >= 7 ? (
          <g {...stroke}>
            <path d="M0 0C8 -3 16 -4 24 0" />
            <path d={curl(24, 6, 6, -Math.PI / 2, 1.2)} />
            <path d="M0 0C-3 8 -4 16 0 24" />
            <path d={curl(6, 24, 6, Math.PI, -1.2)} />
          </g>
        ) : null}
        {level >= 9 ? (
          <>
            <path {...stroke} strokeWidth={1.25} d="M26 0C36 -3 42 3 54 -1" />
            <Leaf x={36} y={0} length={11} angle={38} width={3} fill={color} />
            <Leaf x={44} y={0} length={10} angle={30} width={2.6} fill={color} />
            <Leaf x={53} y={-1} length={9} angle={0} width={2.4} fill={color} />
            <Leaf x={2} y={30} length={12} angle={62} width={3} fill={color} />
            <Leaf x={0} y={30} length={15} angle={90} width={3} fill={color} />
          </>
        ) : null}
        {level >= 11
          ? [0, 1, 2, 3, 4].map((i) => (
              <Leaf key={i} x={5} y={5} length={i === 2 ? 33 : 27} angle={11 + i * 17} width={3.4} fill={i % 2 ? SOFT_GOLD.light : color} />
            ))
          : null}
        {level >= 12
          ? [19.5, 36.5, 53.5, 70.5].map((angle) => <circle key={angle} transform={`translate(5 5) rotate(${angle})`} cx={31} r={1.5} fill={color} />)
          : null}
      </g>
    </>
  )
}

/** The middle of the top and bottom edges: a diamond, then a spray of leaves. */
function Middle({ level, spray, color }: { level: number; spray: boolean; color: string }) {
  if (level < 8) return null
  if (!spray) return <Diamond width={level >= 11 ? 6 : 4} height={level >= 11 ? 6 : 4} fill={color} />
  const stroke = { fill: 'none', stroke: color, strokeWidth: 1.1, strokeLinecap: 'round' } as const
  return (
    <>
      {both(
        <>
          <Leaf x={0} y={1} length={16} angle={40} width={3.5} fill={color} />
          <Leaf x={16} y={4} length={12} angle={65} width={3} fill={SOFT_GOLD.light} />
          <path {...stroke} d="M4 0C12 4 18 6 26 2" />
          <path {...stroke} d={curl(26, 7, 5, -Math.PI / 2, 1.15)} />
          <path {...stroke} strokeWidth={1.25} d="M30 1C38 -1 44 3 52 0" />
          <circle cx={56} r={1.8} fill={color} />
        </>,
      )}
      <Leaf x={0} y={2} length={17} angle={90} width={4} fill={color} />
      <Diamond width={6} height={6} fill={color} />
      {level >= 15
        ? Array.from({ length: 13 }, (_, i) => {
            const x = (i - 6) * 9.6
            return <circle key={i} cx={x} cy={21 - 13 * (x / 58) ** 2} r={1.2} fill={SOFT_GOLD.light} />
          })
        : null}
    </>
  )
}

function Side({ level, color }: { level: number; color: string }) {
  return (
    <>
      <Diamond width={4} height={7} fill={color} />
      <circle cy={-12} r={1.6} fill={color} />
      <circle cy={12} r={1.6} fill={color} />
      {level >= 11 ? (
        <>
          <Leaf x={3} y={0} length={14} angle={0} width={3.5} fill={color} />
          <Leaf x={2} y={-3} length={11} angle={-42} width={2.6} fill={color} />
          <Leaf x={2} y={3} length={11} angle={42} width={2.6} fill={color} />
        </>
      ) : null}
    </>
  )
}

/** A second line round the outside, from Archmage. */
function Border({ level }: { level: number }) {
  return (
    <>
      <Line inset={1} radius={11} stroke={SOFT_GOLD.main} width={2} />
      {level >= 18 ? <Line inset={4.5} radius={8} stroke={SOFT_GOLD.dark} width={0.75} /> : null}
    </>
  )
}

const LAUREL: [number, number, number, number][] = [
  [39, 21, 12, -8], [45, 15, 12, 2], [48, 7, 12, -10], [48, -1, 12, -28], [46, -8, 12, -75], [45, 13, 9, -150], [47, 4, 9, -140],
]

/** Gold pressed into a spellbook's cover. It starts blank, and every level adds a line, a leaf or a flourish. */
export function BookFrame({ level }: { level: number }) {
  const color = level >= 5 ? SOFT_GOLD.main : '#8f78d8'
  const inset = level >= 17 ? 11 : 9
  return (
    <>
      <svg className="frame-edge">
        <Line inset={0.5} radius={12} stroke="var(--violet-line)" width={1} />
        {level >= 17 ? <Border level={level} /> : null}
        {level >= 4 ? <NotchedLine inset={inset} color={color} width={level >= 15 ? 2 : 1.25} /> : level >= 2 ? <Line inset={inset} radius={8} stroke={color} width={1.5} /> : null}
        {level >= 6 ? <NotchedLine inset={inset + 4} color={color} width={0.75} /> : null}
        {level >= 3 ? <Corners><Corner level={level} color={color} inset={inset} /></Corners> : null}
        <At x="50%" y="0"><g transform={`translate(0 ${inset + (level >= 13 ? 6 : 2)})`}><Middle level={level} spray={level >= 13} color={color} /></g></At>
        <At x="50%" y="100%" turn="1 -1"><g transform={`translate(0 ${inset + (level >= 14 ? 6 : 2)})`}><Middle level={level} spray={level >= 14} color={color} /></g></At>
        {level >= 10 ? <Sides><g transform={`translate(${inset + 4} 0)`}><Side level={level} color={color} /></g></Sides> : null}
        {level >= 20 ? (
          <>
            <Corners>
              <path d="M0 12V22L22 0H12A12 12 0 0 0 0 12Z" fill={SOFT_GOLD.main} />
            </Corners>
            <At x="50%" y="0"><g transform="scale(0.75)"><Crown gold={SOFT_GOLD} /></g></At>
          </>
        ) : null}
      </svg>
      {level >= 16 ? (
        <AroundNumber>
          {both(
            <>
              <path d="M36 22C46 20 50 8 46 -8" fill="none" stroke={color} strokeWidth={1.25} strokeLinecap="round" />
              {LAUREL.map(([x, y, length, angle], i) => (
                <Leaf key={i} x={x} y={y} length={length} angle={angle} width={3} fill={i < 5 ? SOFT_GOLD.light : color} />
              ))}
              {level >= 19 ? (
                <>
                  <Star x={78} y={-14} size={5} fill={SOFT_GOLD.light} />
                  <Star x={92} y={4} size={3} fill={SOFT_GOLD.light} />
                  <Star x={74} y={18} size={3} fill={SOFT_GOLD.light} />
                </>
              ) : null}
            </>,
          )}
        </AroundNumber>
      ) : null}
    </>
  )
}

/** An open book, its pages lifting towards the edges. */
const OPEN_BOOK = 'M0 -17C10 -24 23 -24 34 -20V19C23 15 10 15 0 22C-10 15 -23 15 -34 19V-20C-23 -24 -10 -24 0 -17Z'

/** A bookmark, then a closed book, then an open one, then one in gold with a flourish. */
export function BookBadge({ level }: { level: number }) {
  const rank = rankIndex(level)
  const edge = { fill: 'var(--violet-deep)', strokeWidth: 2, strokeLinejoin: 'round' } as const
  if (rank === 0) return <path {...edge} d="M-17 -26H17V28L0 18L-17 28Z" stroke="#8f78d8" />
  if (rank === 1)
    return (
      <>
        <rect {...edge} x={-23} y={-27} width={46} height={54} rx={4} stroke={SOFT_GOLD.main} />
        <path d="M-16 -27V27" stroke={SOFT_GOLD.main} strokeWidth={2} />
      </>
    )

  const gold = rank === 3
  return (
    <g transform={gold ? 'scale(0.9)' : undefined}>
      {gold ? (
        <>
          {both(<Leaf x={3} y={-18} length={18} angle={-52} width={4} fill={SOFT_GOLD.main} />)}
          <Leaf x={0} y={-17} length={21} angle={-90} width={4.5} fill={SOFT_GOLD.light} />
          <path d="M-38 -15V25C-25 21 -11 21 0 28C11 21 25 21 38 25V-15" fill="none" stroke={SOFT_GOLD.main} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        </>
      ) : null}
      <path {...edge} d={OPEN_BOOK} stroke={gold ? SOFT_GOLD.light : '#d5cbe8'} />
      <path d="M0 -17V-11M0 13V22" stroke={gold ? SOFT_GOLD.light : '#d5cbe8'} strokeWidth={2} strokeLinecap="round" />
    </g>
  )
}
