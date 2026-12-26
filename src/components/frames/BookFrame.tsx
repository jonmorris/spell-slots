import { AroundNumber, At, Corners, Crown, Diamond, GOLD, Line, Sides, Star, both, flipped } from './parts'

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

const PAGE = { light: '#f3e6cd', shade: '#d9c39a', line: '#a98d5e' }

/** A page of the open book, on the right. Each one further back reaches a little higher. */
function Page({ back, fill }: { back: number; fill: string }) {
  const top = -15 - back * 2.5
  return <path d={`M0 ${top + 4}C10 ${top - 4} 22 ${top - 4} ${32 - back} ${top}V${20 - back * 2}C22 15 10 16 0 24Z`} fill={fill} stroke={PAGE.line} strokeWidth={0.6} />
}

/** The level sits here once the book is open. */
const Plaque = () => (
  <>
    <path d="M0 -21L18 -8V10L0 23L-18 10V-8Z" fill={GOLD.dark} />
    <path d="M0 -19.5L16.8 -7.4V9.4L0 21.5L-16.8 9.4V-7.4Z" fill={GOLD.main} />
    <path d="M0 -17L14.8 -6.4V8.4L0 19L-14.8 8.4V-6.4Z" fill="var(--violet-deep)" />
  </>
)

/** A bookmark, then a closed book, then an open one, then one with gold pages and a laurel. */
export function BookBadge({ level }: { level: number }) {
  if (level < 5)
    return (
      <>
        <path d="M-17 -27H17V29L0 18L-17 29Z" fill="var(--violet-deep)" stroke="#8f78d8" strokeWidth={1.5} strokeLinejoin="round" />
        {level >= 2 ? <path d="M-13.5 -23.5H13.5V22.5L0 13.8L-13.5 22.5Z" fill="none" stroke="#8f78d8" strokeWidth={0.75} /> : null}
        {level >= 3 ? <path d="M-20 -31H20V-25H-20Z" fill="#8f78d8" /> : null}
        {level >= 4 ? <><Diamond y={-17} width={4} height={4} fill={GOLD.main} />{both(<Leaf x={3} y={-17} length={9} angle={0} width={2} fill={GOLD.main} />)}</> : null}
      </>
    )

  if (level < 11)
    return (
      <g transform="translate(-3 1)">
        {level >= 10 ? <path d="M6 24H13V37L9.5 33L6 37Z" fill="var(--tier-3)" /> : null}
        <rect x={-19} y={-26} width={43} height={56} rx={2} fill={PAGE.shade} />
        <path d="M-17 27.5H22.5M-17 29H22.5" stroke={PAGE.line} strokeWidth={0.6} />
        <rect x={-23} y={-30} width={46} height={56} rx={3} fill="#4a3390" stroke={GOLD.dark} strokeWidth={1} />
        <rect x={-23} y={-30} width={7} height={56} rx={2} fill="var(--violet)" />
        {level >= 9 ? [-22, -12, 8, 18].map((y) => <rect key={y} x={-23.5} y={y - 1.5} width={8} height={3} fill={GOLD.main} />) : null}
        <rect x={-13} y={-26} width={32} height={48} rx={1} fill="none" stroke={GOLD.main} strokeWidth={1} />
        {level >= 7 ? <rect x={-10.5} y={-23.5} width={27} height={43} rx={1} fill="none" stroke={GOLD.main} strokeWidth={0.5} /> : null}
        {level >= 6 ? <path d="M23 -30V-20L13 -30ZM23 26V16L13 26Z" fill={GOLD.light} /> : null}
        {level >= 7 ? <Star x={3} y={-17} size={4.5} fill={GOLD.light} /> : null}
        {level >= 8 ? <path d="M20.5 -4.5H26.5V3.5H20.5L18.5 -0.5Z" fill={GOLD.main} stroke={GOLD.dark} strokeWidth={0.75} /> : null}
      </g>
    )

  const gold = level >= 17
  const pages = gold ? 3 : level >= 15 ? 3 : level >= 13 ? 2 : 1
  return (
    <>
      {gold
        ? both([-80, -62, -44, -26].map((angle, i) => <Leaf key={angle} x={4} y={-10} length={(level >= 18 ? 27 : 24) + i * 2} angle={angle} width={5} fill={i % 2 ? GOLD.light : GOLD.main} />))
        : level >= 14
          ? both([-72, -48].map((angle) => <Leaf key={angle} x={4} y={-10} length={25} angle={angle} width={4.5} fill={GOLD.main} />))
          : null}
      {both(<path d="M0 25C10 19 22 18 35 23V-13H31V18C22 14 10 15 0 21Z" fill={gold ? GOLD.main : 'var(--violet)'} stroke={gold ? GOLD.dark : 'var(--violet-deep)'} strokeWidth={0.75} />)}
      {Array.from({ length: pages }, (_, i) => pages - 1 - i).map((back) => (
        <g key={back}>
          <Page back={back} fill={gold ? (back % 2 ? GOLD.dark : GOLD.light) : back % 2 ? PAGE.shade : PAGE.light} />
          {flipped(<Page back={back} fill={gold ? (back % 2 ? GOLD.dark : GOLD.main) : PAGE.shade} />)}
        </g>
      ))}
      {level >= 12 ? both(<path d="M20 -10C23 -11 26 -11 28.5 -10M21 -4C24 -5 26 -5 28.5 -4M21 2C24 1 26 1 28.5 2M21 8C24 7 26 7 28.5 8" fill="none" stroke={PAGE.line} strokeWidth={1} />) : null}
      {level >= 16 ? <path d="M-3.5 20H3.5V35L0 31L-3.5 35Z" fill="var(--tier-3)" /> : null}
      <Plaque />
      {level >= 19 ? both(<Star x={29} y={-28} size={4.5} fill={GOLD.light} />) : null}
      {level >= 20 ? <g transform="translate(0 -23) scale(0.85)"><Crown /></g> : null}
    </>
  )
}
