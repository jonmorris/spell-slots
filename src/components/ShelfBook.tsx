import type { ReactNode } from 'react'
import type { CatalogEntry } from '../game/catalog'
import { isAdded } from '../game/tiers'
import { useGame } from '../store'

interface ShelfBookProps {
  /** Books with the same shelf open one at a time. */
  shelf: string
  title: string
  note: string
  children: ReactNode
}

/** A closed book in a short list. Tapping it shows what is inside. */
export function ShelfBook({ shelf, title, note, children }: ShelfBookProps) {
  return (
    <details className="shelf-book" name={shelf}>
      <summary>
        <span className="pick-name">{title}</span>
        <span className="section-note">{note}</span>
      </summary>
      {children}
    </details>
  )
}

/** A book of spells the player can add to their own, all of them open. */
export function AddBook({ title, entries }: { title: string; entries: CatalogEntry[] }) {
  const { state, dispatch } = useGame()
  const added = entries.filter((e) => isAdded(state, e.id)).length
  return (
    <ShelfBook shelf="add" title={title} note={`${entries.length} spell${entries.length === 1 ? '' : 's'}${added > 0 ? ` · ${added} added` : ''}`}>
      {entries.map((entry) => {
        const has = isAdded(state, entry.id)
        return (
          <div className="entry" key={entry.id}>
            <span className="book-body pick-name">{entry.name}</span>
            <button
              className="btn small"
              disabled={has}
              aria-label={has ? `${entry.name} added` : `Add ${entry.name}`}
              onClick={() => dispatch({ type: 'addFromBook', catalogId: entry.id })}
            >
              {has ? 'Added' : 'Add'}
            </button>
          </div>
        )
      })}
    </ShelfBook>
  )
}
