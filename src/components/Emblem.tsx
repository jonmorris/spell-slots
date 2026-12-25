/** Emblems a signature spell can wear, each a few strokes on the same round field. */
const MARKS = [
  { name: 'Star', path: 'm16 7 2.6 6.2 6.7.6-5 4.4 1.5 6.6L16 21.3l-5.8 3.5 1.5-6.6-5-4.4 6.7-.6z' },
  { name: 'Moon', path: 'M20.5 8a9 9 0 1 0 4 12.5A8 8 0 0 1 20.5 8z' },
  { name: 'Flame', path: 'M16 6c1 5 6 6.5 6 12a6 6 0 0 1-12 0c0-3 2-4 2.5-6.5C14.5 12.5 15 9 16 6z' },
  { name: 'Leaf', path: 'M8 24C7 13 13 8 25 8c0 12-5 17-14 15M8 24c3-6 6-9 11-11' },
  { name: 'Wave', path: 'M6 13c3-4 6-4 10 0s7 4 10 0M6 20c3-4 6-4 10 0s7 4 10 0' },
  { name: 'Knot', path: 'M11 11h10v10H11zM16 6l10 10-10 10L6 16z' },
]

export const EMBLEMS = MARKS.map((m) => m.name)

export function Emblem({ art, large }: { art: number; large?: boolean }) {
  const mark = MARKS[art] ?? MARKS[0]
  return (
    <svg className={large ? 'emblem large' : 'emblem'} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15" />
      <path d={mark.path} />
    </svg>
  )
}
