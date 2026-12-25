import { AroundNumber, At, Corners, Crown, Diamond, GOLD, Line, Sides, Star, both } from './parts'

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
  const stroke = { fill: 'none', stroke: color, strokeWidth: 1.5, strokeLinecap: 'round' } as const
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
              <Leaf key={i} x={5} y={5} length={i === 2 ? 33 : 27} angle={11 + i * 17} width={3.4} fill={i % 2 ? GOLD.light : color} />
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
  const stroke = { fill: 'none', stroke: color, strokeWidth: 1.5, strokeLinecap: 'round' } as const
  return (
    <>
      {both(
        <>
          <Leaf x={0} y={1} length={16} angle={40} width={3.5} fill={color} />
          <Leaf x={16} y={4} length={12} angle={65} width={3} fill={GOLD.light} />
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
            return <circle key={i} cx={x} cy={21 - 13 * (x / 58) ** 2} r={1.2} fill={GOLD.light} />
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

/** The gold band round the outside, from Archmage. */
function Band({ level }: { level: number }) {
  const across = [13, 17, 21, 25, 29, 33, 37]
  const down = [22, 28, 34]
  const ends = (list: number[]) => [...list, ...list.map((n) => 100 - n)]
  return (
    <>
      <Line inset={3.5} radius={9} stroke={GOLD.main} width={7} />
      {level >= 18 ? (
        <>
          {ends(across).map((n) => (
            <g key={n}>
              <At x={`${n}%`} y="0"><Diamond y={3.5} width={3.6} height={2} fill="var(--violet-deep)" /></At>
              <At x={`${n}%`} y="100%"><Diamond y={-3.5} width={3.6} height={2} fill="var(--violet-deep)" /></At>
            </g>
          ))}
          {ends(down).map((n) => (
            <g key={n}>
              <At x="0" y={`${n}%`}><Diamond x={3.5} width={2} height={3.6} fill="var(--violet-deep)" /></At>
              <At x="100%" y={`${n}%`}><Diamond x={-3.5} width={2} height={3.6} fill="var(--violet-deep)" /></At>
            </g>
          ))}
        </>
      ) : null}
    </>
  )
}

const LAUREL: [number, number, number, number][] = [
  [39, 21, 12, -8], [45, 15, 12, 2], [48, 7, 12, -10], [48, -1, 12, -28], [46, -8, 12, -75], [45, 13, 9, -150], [47, 4, 9, -140],
]

/** Gold pressed into a spellbook's cover. It starts blank, and every level adds a line, a leaf or a flourish. */
export function BookFrame({ level }: { level: number }) {
  const color = level >= 5 ? GOLD.main : '#8f78d8'
  const inset = level >= 17 ? 14 : 9
  return (
    <>
      <svg className="frame-edge">
        <Line inset={0.5} radius={12} stroke="var(--violet-line)" width={1} />
        {level >= 17 ? <Band level={level} /> : null}
        {level >= 4 ? <NotchedLine inset={inset} color={color} width={level >= 15 ? 3 : 1.5} /> : level >= 2 ? <Line inset={inset} radius={8} stroke={color} width={1.5} /> : null}
        {level >= 6 ? <NotchedLine inset={inset + 4} color={color} width={0.75} /> : null}
        {level >= 3 ? <Corners><Corner level={level} color={color} inset={inset} /></Corners> : null}
        <At x="50%" y="0"><g transform={`translate(0 ${inset + (level >= 13 ? 6 : 2)})`}><Middle level={level} spray={level >= 13} color={color} /></g></At>
        <At x="50%" y="100%" turn="1 -1"><g transform={`translate(0 ${inset + (level >= 14 ? 6 : 2)})`}><Middle level={level} spray={level >= 14} color={color} /></g></At>
        {level >= 10 ? <Sides><g transform={`translate(${inset + 4} 0)`}><Side level={level} color={color} /></g></Sides> : null}
        {level >= 20 ? (
          <>
            <Corners>
              <path d="M0 12V34L9 28L28 9L34 0H12A12 12 0 0 0 0 12Z" fill={GOLD.light} />
              <Star x={12} y={12} size={7} fill="var(--violet-deep)" />
            </Corners>
            <At x="50%" y="0"><Crown /></At>
          </>
        ) : null}
      </svg>
      {level >= 16 ? (
        <AroundNumber>
          {both(
            <>
              <path d="M36 22C46 20 50 8 46 -8" fill="none" stroke={color} strokeWidth={1.25} strokeLinecap="round" />
              {LAUREL.map(([x, y, length, angle], i) => (
                <Leaf key={i} x={x} y={y} length={length} angle={angle} width={3} fill={i < 5 ? GOLD.light : color} />
              ))}
              {level >= 19 ? (
                <>
                  <Star x={78} y={-14} size={5} fill={GOLD.light} />
                  <Star x={92} y={4} size={3} fill={GOLD.light} />
                  <Star x={74} y={18} size={3} fill={GOLD.light} />
                </>
              ) : null}
            </>,
          )}
        </AroundNumber>
      ) : null}
    </>
  )
}

/** The same line and corners around the level at the top of the app. */
export function BookBadge({ level }: { level: number }) {
  const gold = level >= 5
  const color = gold ? GOLD.main : '#8f78d8'
  return (
    <>
      <Line inset={0.5} radius={9.5} stroke={level >= 17 ? GOLD.main : 'var(--violet-line)'} width={level >= 17 ? 2.5 : 1} />
      {level >= 2 ? <Line inset={level >= 17 ? 4 : 3} radius={6.5} stroke={color} width={gold ? 1 : 0.75} /> : null}
      {level >= 7 ? (
        <Corners>
          {(level >= 11 ? [17, 45, 73] : [45]).map((angle) => (
            <Leaf key={angle} x={4} y={4} length={angle === 45 ? 9 : 8} angle={angle} width={1.8} fill={angle === 45 ? GOLD.light : color} />
          ))}
        </Corners>
      ) : level >= 3 ? <Corners><circle cx={6.5} cy={6.5} r={1} fill={color} /></Corners> : null}
      {level >= 20 ? <At x="50%" y="-1"><g transform="scale(0.5)"><Crown /></g></At> : null}
    </>
  )
}
