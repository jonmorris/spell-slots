import { MAX_LEVEL, rankIndex } from '../../game/config'
import { AroundNumber, Corners, Crown, Diamond, GOLD, SOFT_GOLD, Line, Star, both, outline, type Point } from './parts'

/** A point this far from the middle, turned clockwise from the top. */
const at = (radius: number, angle: number): Point => [radius * Math.sin(angle), -radius * Math.cos(angle)]
const around = (count: number) => Array.from({ length: count }, (_, i) => (i * 2 * Math.PI) / count)

/** One spike of a compass rose, lit on one side. */
function Spike({ angle, length, width, colors }: { angle: number; length: number; width: number; colors: [string, string] }) {
  return (
    <>
      <path d={outline([[0, 0], at(48, angle - width), at(length, angle)])} fill={colors[0]} />
      <path d={outline([[0, 0], at(48, angle + width), at(length, angle)])} fill={colors[1]} />
    </>
  )
}

function Rose({ level }: { level: number }) {
  const rank = rankIndex(level)
  if (!rank) return null
  const long = rank === 1 ? (level >= 8 ? 65 : 61) : level >= 14 ? 69 : 65
  return (
    <>
      {around(rank === 1 ? 4 : 8).map((angle, i) => {
        const slant = rank > 1 && i % 2 === 1
        // The rank is written below, so the spike pointing at it stays short.
        const down = Math.abs(angle - Math.PI) < 0.01
        return (
          <Spike
            key={i}
            angle={angle}
            length={down ? 60 : slant ? long - 8 : long}
            width={rank === 1 ? 0.16 : 0.2}
            colors={slant ? ['#6f51b8', '#533493'] : ['#9a80dc', '#6a47bd']}
          />
        )
      })}
    </>
  )
}

function Sunburst() {
  return (
    <>
      {around(32).map((angle, i) => {
        const length = i % 4 === 0 ? 70 : i % 2 ? 59 : 64
        const nearRank = Math.abs(i - 16) < 4
        return <path key={i} d={outline([at(50, angle - 0.05), at(nearRank ? Math.min(length, 62) : length, angle), at(50, angle + 0.05)])} fill={i % 2 ? SOFT_GOLD.dark : SOFT_GOLD.main} />
      })}
    </>
  )
}

/** The moon's phases, on a line out from the ring. */
function Moons({ level }: { level: number }) {
  if (level < 7) return null
  const count = level >= 16 ? 4 : level >= 13 ? 3 : level >= 9 ? 2 : 1
  const last = level >= 17 ? 134 : level >= 11 ? 128 : 104
  return (
    <>
      <path d={`M50 0H${last}`} stroke={level >= 17 ? SOFT_GOLD.main : 'var(--violet-line)'} strokeWidth={1.25} />
      {[0, 1, 2, 3].slice(0, count).map((i) => {
        const r = 6 - i
        // The lit edge, then back along the shadow's.
        const shadow = [0, r * 0.45, r * 1.2, r * 3][i]
        return (
          <g key={i} transform={`translate(${84 + i * 16} 0)`}>
            <circle r={r} fill={i ? 'var(--violet-deep)' : SOFT_GOLD.main} stroke={SOFT_GOLD.main} strokeWidth={1} />
            {i ? <path d={`M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${i === 1 ? r * 1.15 : shadow} ${i === 1 ? r * 1.6 : shadow * 1.2} 0 0 ${i === 1 ? 1 : 0} 0 ${-r}Z`} fill={SOFT_GOLD.main} /> : null}
          </g>
        )
      })}
    </>
  )
}

const STARS: [number, number, number, number][] = [
  [15, 112, -18, 5], [15, 126, 18, 4], [15, 108, 26, 3], [18, 128, -28, 4], [18, 130, 38, 3], [18, 118, 46, 5],
]

/** A ring around the number with a mark for every level. Each rank adds to the sky around it. */
export function AstrolabeFrame({ level }: { level: number }) {
  const rank = rankIndex(level)
  return (
    <>
      <svg className="frame-edge">
        <Line inset={0.5} radius={12} stroke="var(--violet-line)" width={1} />
        {level >= 19 ? (
          <>
            <Line inset={0} radius={12} stroke={SOFT_GOLD.main} width={2} />
            <Line inset={5} radius={8} stroke={SOFT_GOLD.main} width={0.75} />
          </>
        ) : null}
        {level >= 20 ? <Corners><Star x={16} y={16} size={5} fill={SOFT_GOLD.light} /></Corners> : null}
      </svg>
      <AroundNumber>
        {both(
          <>
            <Moons level={level} />
            {level >= 12 ? (
              <>
                <path d="M86 -38A94 94 0 0 1 86 38" fill="none" stroke={level >= 17 ? SOFT_GOLD.main : '#8f78d8'} strokeWidth={1.25} />
                <circle cx={86} cy={-38} r={2.5} fill={SOFT_GOLD.main} />
                <circle cx={86} cy={38} r={2.5} fill={SOFT_GOLD.main} />
              </>
            ) : null}
            {STARS.filter(([from]) => level >= from).map(([, x, y, size]) => <Star key={`${x} ${y}`} x={x} y={y} size={size} fill={SOFT_GOLD.light} />)}
            {level >= 6 && level < 11 ? (
              <>
                <circle cx={47} cy={-47} r={2.5} fill={SOFT_GOLD.main} />
                <circle cx={47} cy={47} r={2.5} fill={SOFT_GOLD.main} />
              </>
            ) : null}
          </>,
        )}
        {level >= 17 ? <Sunburst /> : null}
        <Rose level={level} />
        <circle r={54} fill={['var(--violet-line)', '#8f78d8', '#8f78d8', SOFT_GOLD.main][rank]} />
        <circle r={rank ? 52 : 53} fill="var(--bg-deep)" />
        {around(MAX_LEVEL).map((angle, i) => (
          <path
            key={i}
            d={outline([at(43, angle - 0.115), at(49, angle - 0.115), at(49, angle + 0.115), at(43, angle + 0.115)])}
            fill={i < level ? SOFT_GOLD.main : '#3a3158'}
          />
        ))}
        <circle r={39} fill="var(--violet-deep)" stroke={rank >= 2 ? SOFT_GOLD.main : 'var(--violet-line)'} strokeWidth={1.5} />
        {level >= 10 ? <Diamond y={39} width={5} height={6} fill={SOFT_GOLD.light} /> : null}
        {level >= 14 ? both(<Diamond x={39} width={3.5} height={5} fill={SOFT_GOLD.light} />) : null}
        {level >= 20 ? <g transform="translate(0 -60) scale(0.85)"><Crown gold={SOFT_GOLD} /></g> : null}
      </AroundNumber>
    </>
  )
}

/** A spike from the edge of the crest's middle. */
function Ray({ angle, length, width, colors }: { angle: number; length: number; width: number; colors: [string, string] }) {
  return (
    <>
      <path d={outline([[0, 0], at(17, angle - width), at(length, angle)])} fill={colors[0]} />
      <path d={outline([[0, 0], at(17, angle + width), at(length, angle)])} fill={colors[1]} />
    </>
  )
}

const VIOLET: [string, string] = ['#b79bff', '#7c4fe0']
const GOLDEN: [string, string] = [GOLD.light, '#d99a3c']

/** A moon that fills out, then a compass, then a star, then the sun. */
export function AstrolabeBadge({ level }: { level: number }) {
  if (level < 5) {
    // The dark side slides off as the levels go by.
    const slide = level * 2.2
    return (
      <>
        <circle r={26} fill="var(--violet-deep)" stroke="var(--violet-line)" strokeWidth={1} />
        <mask id="badge-moon">
          <circle r={26} fill="#fff" />
          <circle cx={slide} cy={-slide / 3} r={25.5} fill="#000" />
        </mask>
        <circle r={26} fill={GOLD.main} mask="url(#badge-moon)" />
        {level >= 3 ? <Star x={17} y={-27} size={5} fill={GOLD.light} /> : null}
        {level >= 4 ? <Star x={28} y={-17} size={3.5} fill={GOLD.light} /> : null}
      </>
    )
  }

  const quarters = [0, 1, 2, 3].map((i) => (i * Math.PI) / 2)
  const diagonals = quarters.map((angle) => angle + Math.PI / 4)
  const middle = (ring: string) => (
    <>
      <circle r={20} fill={ring} />
      <circle r={18} fill="var(--violet-deep)" />
    </>
  )

  if (level < 11)
    return (
      <>
        {level >= 9 ? <circle r={29} fill="none" stroke={GOLD.main} strokeWidth={1} /> : null}
        {level >= 6 ? diagonals.map((angle) => <Ray key={angle} angle={angle} length={level >= 8 ? 30 : 26} width={0.32} colors={['#8460d8', '#5b35b8']} />) : null}
        {quarters.map((angle) => <Ray key={angle} angle={angle} length={level >= 7 ? 38 : 34} width={0.42} colors={VIOLET} />)}
        {level >= 10 ? diagonals.map((angle) => { const [x, y] = at(29, angle); return <circle key={angle} cx={x} cy={y} r={2.5} fill={GOLD.main} /> }) : null}
        {middle('#b79bff')}
      </>
    )

  if (level < 17) {
    const between = around(16).filter((_, i) => i % 2)
    return (
      <>
        {level >= 12 ? between.map((angle) => <Ray key={angle} angle={angle} length={level >= 14 ? 31 : 27} width={0.2} colors={GOLDEN} />) : null}
        {diagonals.map((angle) => <Ray key={angle} angle={angle} length={level >= 13 ? 37 : 33} width={0.36} colors={['#9a75f0', '#5b35b8']} />)}
        {quarters.map((angle) => <Ray key={angle} angle={angle} length={38} width={0.36} colors={VIOLET} />)}
        {level >= 15 ? <circle r={23} fill="none" stroke={GOLD.main} strokeWidth={1} /> : null}
        {middle(GOLD.main)}
        {level >= 16 ? quarters.map((angle) => { const [x, y] = at(19, angle); return <Diamond key={angle} x={x} y={y} width={3} height={3} fill={GOLD.light} /> }) : null}
      </>
    )
  }

  return (
    <>
      {around(24).filter((_, i) => i % 3).map((angle) => <Ray key={angle} angle={angle} length={level >= 18 ? 32 : 29} width={0.13} colors={[GOLD.main, GOLD.dark]} />)}
      {around(8).map((angle) => <Ray key={angle} angle={angle} length={39} width={0.3} colors={GOLDEN} />)}
      {level >= 19 ? around(8).map((angle) => <Ray key={angle} angle={angle} length={29} width={0.16} colors={VIOLET} />) : null}
      <circle r={22} fill={GOLD.dark} />
      <circle r={21} fill={GOLD.light} />
      <circle r={18.5} fill="var(--violet-deep)" />
      {level >= 20 ? <g transform="translate(0 -25) scale(0.9)"><Crown /></g> : null}
    </>
  )
}
