import { useRef, type ReactNode } from 'react'

/* Both keep the page still when something on it changes. See DECISIONS.md, "Nothing moves by itself". */

/** One text in the room of every text that can take its place, so a longer or shorter one moves nothing. */
export function Room({ of, children }: { of: ReactNode[]; children: ReactNode }) {
  return (
    <span className="room">
      {of.map((text, i) => <span className="unseen" key={i}>{text}</span>)}
      <span>{children}</span>
    </span>
  )
}

/** Something that goes away once it is used. Its place stays empty until the page is next opened. */
export function Keep({ children }: { children: ReactNode }) {
  const last = useRef<ReactNode>(null)
  if (children) last.current = children
  if (!last.current) return null
  return <div className={children ? 'keep' : 'keep unseen'}>{last.current}</div>
}
