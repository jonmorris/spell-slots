import type { ReactNode } from 'react'
import type { CatalogEntry } from '../game/catalog'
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

/** A book of spells the player can add to their own. */
export function LibraryBook({ title, entries, children }: { title: string; entries: CatalogEntry[]; children?: ReactNode }) {
  const { state, dispatch } = useGame()
  const isAdded = (id: string) => state.spells.some((s) => s.catalogId === id && !s.archived)
  const added = entries.filter((e) => isAdded(e.id)).length
  return (
    <ShelfBook
      shelf="library"
      title={title}
      note={`${entries.length} spell${entries.length === 1 ? '' : 's'}${added > 0 ? ` · ${added} added` : ''}`}
    >
      {children}
      {entries.map((entry) => (
        <div className="entry" key={entry.id}>
          <span className="book-body">
            <span className="pick-name">{entry.name}</span>
          </span>
          <button
            className="btn small"
            disabled={isAdded(entry.id)}
            aria-label={isAdded(entry.id) ? `${entry.name} added` : `Add ${entry.name}`}
            onClick={() => dispatch({ type: 'addFromBook', catalogId: entry.id })}
          >
            {isAdded(entry.id) ? 'Added' : 'Add'}
          </button>
        </div>
      ))}
    </ShelfBook>
  )
}
