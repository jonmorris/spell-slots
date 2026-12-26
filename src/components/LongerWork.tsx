import type { ReactNode } from 'react'
import { ChevronRightIcon } from '../ui/icons'

/** One thing under way on the Quests page. The note starts with its kind. */
export function UnderWayRow({ name, note, line, children }: { name: string; note: string; line?: ReactNode; children: ReactNode }) {
  return (
    <div className="book-row">
      <div className="book-open">
        <span className="pick-name">{name}</span>
        {line}
        <span className="section-note">{note}</span>
      </div>
      {children}
    </div>
  )
}

/** A kind of thing to start or write, saying how it differs from the others. It opens a sheet. */
export function KindRow({ name, about, onPick }: { name: string; about: string; onPick: () => void }) {
  return (
    <div className="book-row">
      <button className="book-open with-chevron" aria-haspopup="dialog" onClick={onPick}>
        <span>
          <span className="pick-name">{name}</span>
          <span className="section-note">{about}</span>
        </span>
        <ChevronRightIcon />
      </button>
    </div>
  )
}
