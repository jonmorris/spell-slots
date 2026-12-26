import type { CSSProperties, ReactNode } from 'react'

/* What the frames around the character card are drawn with. */

export type Point = [number, number]

export const outline = (points: Point[]) => `M${points.map((p) => p.map((n) => Math.round(n * 100) / 100).join(' ')).join('L')}Z`

export const flipped = (part: ReactNode) => <g transform="scale(-1 1)">{part}</g>

/** A part and its mirror image. */
export const both = (part: ReactNode) => <>{part}{flipped(part)}</>

/** Puts a part at a point on the card's edge, whatever size the card is. */
export function At({ x, y, turn = '1 1', children }: { x: string; y: string; turn?: string; children: ReactNode }) {
  return (
    <svg x={x} y={y} overflow="visible">
      <g transform={`scale(${turn})`}>{children}</g>
    </svg>
  )
}

/** The same part in all four corners. It is drawn for the top left. */
export function Corners({ children }: { children: ReactNode }) {
  return (
    <>
      <At x="0" y="0">{children}</At>
      <At x="100%" y="0" turn="-1 1">{children}</At>
      <At x="0" y="100%" turn="1 -1">{children}</At>
      <At x="100%" y="100%" turn="-1 -1">{children}</At>
    </>
  )
}

/** The same part on both sides, halfway down. It is drawn for the left. */
export function Sides({ children }: { children: ReactNode }) {
  return (
    <>
      <At x="0" y="50%">{children}</At>
      <At x="100%" y="50%" turn="-1 1">{children}</At>
    </>
  )
}

/** A line all the way round, this far in from the edge. */
export function Line({ inset, radius, stroke, width }: { inset: number; radius: number; stroke: string; width: number }) {
  const size: CSSProperties = { width: `calc(100% - ${2 * inset}px)`, height: `calc(100% - ${2 * inset}px)` }
  return <rect x={inset} y={inset} rx={radius} fill="none" stroke={stroke} strokeWidth={width} style={size} />
}

/** Parts that belong to the level number, drawn around its middle. They grow with the text. */
export function AroundNumber({ children }: { children: ReactNode }) {
  return (
    <div className="around-number">
      <svg viewBox="-160 -90 320 180">{children}</svg>
    </div>
  )
}

export function Star({ x = 0, y = 0, size, fill }: { x?: number; y?: number; size: number; fill: string }) {
  const points = Array.from({ length: 8 }, (_, i): Point => {
    const angle = (i * Math.PI) / 4
    const r = i % 2 ? size * 0.28 : size
    return [x + r * Math.sin(angle), y - r * Math.cos(angle)]
  })
  return <path d={outline(points)} fill={fill} />
}

export function Diamond({ x = 0, y = 0, width, height, fill }: { x?: number; y?: number; width: number; height: number; fill: string }) {
  return <path d={outline([[x, y - height], [x + width, y], [x, y + height], [x - width, y]])} fill={fill} />
}

/** Stands on the point it is placed at. */
export function Crown({ gold = GOLD }: { gold?: typeof GOLD }) {
  return (
    <>
      <path d="M-17 7L-19 -9L-9 -1L0 -14L9 -1L19 -9L17 7Z" fill={gold.light} />
      <circle cy={-14} r={2.5} fill={gold.main} />
      <circle cx={-19} cy={-9} r={2.2} fill={gold.main} />
      <circle cx={19} cy={-9} r={2.2} fill={gold.main} />
      <Diamond y={2} width={3} height={3.5} fill="var(--violet)" />
    </>
  )
}

export const GOLD = { light: '#ffe4ae', main: 'var(--gold)', dark: '#a9762f' }

/** Quieter, for the frames around the card, so the number stays the brightest thing on it. */
export const SOFT_GOLD = { light: '#e6c88f', main: '#c99c54', dark: '#8a6432' }

/** How far the crest's points reach from its middle. */
export const CREST = 28

/** The crest is a square on its point, and each rank lays another one over it. These are the turns, in degrees. */
export const crestTurns = (rank: number) => Array.from({ length: rank + 1 }, (_, i) => (i * 90) / (rank + 1))
