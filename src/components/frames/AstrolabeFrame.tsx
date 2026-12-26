import { MAX_LEVEL, rankIndex } from '../../game/config'
import { AroundNumber, Corners, Crown, Diamond, GOLD, Line, Star, both, outline, type Point } from './parts'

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
  const long = rank === 1 ? (level >= 8 ? 66 : 62) : level >= 14 ? 72 : 66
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
            colors={slant ? ['#8460d8', '#5b35b8'] : ['#b79bff', '#7c4fe0']}
          />
        )
      })}
    </>
  )
}

function Rays() {
  return (
    <>
      {around(32).map((angle, i) => {
        const length = i % 4 === 0 ? 80 : i % 2 ? 64 : 71
        const nearRank = Math.abs(i - 16) < 4
        return <path key={i} d={outline([at(50, angle - 0.05), at(nearRank ? Math.min(length, 62) : length, angle), at(50, angle + 0.05)])} fill={i % 2 ? GOLD.dark : GOLD.main} />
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
      <path d={`M50 0H${last}`} stroke={level >= 17 ? GOLD.main : 'var(--violet-line)'} strokeWidth={1.25} />
      {[0, 1, 2, 3].slice(0, count).map((i) => {
        const r = 6 - i
        // The lit edge, then back along the shadow's.
        const shadow = [0, r * 0.45, r * 1.2, r * 3][i]
        return (
          <g key={i} transform={`translate(${84 + i * 16} 0)`}>
            <circle r={r} fill={i ? 'var(--violet-deep)' : GOLD.main} stroke={GOLD.main} strokeWidth={1} />
            {i ? <path d={`M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${i === 1 ? r * 1.15 : shadow} ${i === 1 ? r * 1.6 : shadow * 1.2} 0 0 ${i === 1 ? 1 : 0} 0 ${-r}Z`} fill={GOLD.main} /> : null}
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
            <Line inset={0} radius={12} stroke={GOLD.main} width={2} />
            <Line inset={5} radius={8} stroke={GOLD.main} width={0.75} />
          </>
        ) : null}
        {level >= 20 ? <Corners><Star x={16} y={16} size={5} fill={GOLD.light} /></Corners> : null}
      </svg>
      <AroundNumber>
        {both(
          <>
            <Moons level={level} />
            {level >= 12 ? (
              <>
                <path d="M86 -38A94 94 0 0 1 86 38" fill="none" stroke={level >= 17 ? GOLD.main : '#8f78d8'} strokeWidth={1.25} />
                <circle cx={86} cy={-38} r={2.5} fill={GOLD.main} />
                <circle cx={86} cy={38} r={2.5} fill={GOLD.main} />
              </>
            ) : null}
            {STARS.filter(([from]) => level >= from).map(([, x, y, size]) => <Star key={`${x} ${y}`} x={x} y={y} size={size} fill={GOLD.light} />)}
            {level >= 6 && level < 11 ? (
              <>
                <circle cx={47} cy={-47} r={2.5} fill={GOLD.main} />
                <circle cx={47} cy={47} r={2.5} fill={GOLD.main} />
              </>
            ) : null}
          </>,
        )}
        {level >= 17 ? <Rays /> : null}
        <Rose level={level} />
        <circle r={54} fill={['var(--violet-line)', '#8f78d8', '#8f78d8', GOLD.main][rank]} />
        <circle r={rank ? 52 : 53} fill="var(--bg-deep)" />
        {around(MAX_LEVEL).map((angle, i) => (
          <path
            key={i}
            d={outline([at(43, angle - 0.115), at(49, angle - 0.115), at(49, angle + 0.115), at(43, angle + 0.115)])}
            fill={i < level ? GOLD.main : '#3a3158'}
          />
        ))}
        <circle r={39} fill="var(--violet-deep)" stroke={rank >= 2 ? GOLD.main : 'var(--violet-line)'} strokeWidth={1.5} />
        {level >= 10 ? <Diamond y={39} width={5} height={6} fill={GOLD.light} /> : null}
        {level >= 14 ? both(<Diamond x={39} width={3.5} height={5} fill={GOLD.light} />) : null}
        {level >= 20 ? <g transform="translate(0 -60) scale(1.2)"><Crown /></g> : null}
      </AroundNumber>
    </>
  )
}

/** The ring on its own, around the level at the top of the app. */
export function AstrolabeBadge({ level }: { level: number }) {
  const rank = rankIndex(level)
  return (
    <g transform="translate(24 24)">
      {rank ? (
        <g transform={`scale(${[0, 0.48, 0.45, 0.4][rank]})`}>
          {rank === 3 ? <Rays /> : null}
          <Rose level={level} />
        </g>
      ) : null}
      <circle r={24} fill="var(--bg-deep)" stroke={['var(--violet-line)', '#8f78d8', '#8f78d8', GOLD.main][rank]} strokeWidth={1} />
      {around(MAX_LEVEL).map((angle, i) => (
        <path
          key={i}
          d={outline([at(19.75, angle - 0.11), at(22.5, angle - 0.11), at(22.5, angle + 0.11), at(19.75, angle + 0.11)])}
          fill={i < level ? GOLD.main : '#3a3158'}
        />
      ))}
      <circle r={18.5} fill="var(--violet-deep)" />
      {level >= 20 ? <g transform="translate(0 -26) scale(0.5)"><Crown /></g> : null}
    </g>
  )
}
