import { useState, type ReactNode } from 'react'
import { ChevronDownIcon } from '../ui/icons'

/** A section that starts closed, for a list that only grows. */
export function Fold({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <section className="section">
      <h2>
        <button className="section-head section-fold" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="section-title">{title}</span>
          <span className="section-note">{note}</span>
          <ChevronDownIcon />
        </button>
      </h2>
      {open ? children : null}
    </section>
  )
}
