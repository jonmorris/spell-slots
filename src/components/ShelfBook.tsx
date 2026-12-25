import type { ReactNode } from 'react'
import type { CatalogEntry, HigherEntry } from '../game/catalog'
import { daysTowards, isAdded, isEarned, tierOf } from '../game/tiers'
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

interface LibraryBookProps {
  title: string
  entries: CatalogEntry[]
  higher?: HigherEntry[]
  children?: ReactNode
}

/** A book of spells the player can add to their own. The next tier of each is listed under it, with what it takes. */
export function LibraryBook({ title, entries, higher = [], children }: LibraryBookProps) {
  const { state } = useGame()
  const isOpen = (entry: HigherEntry) => isEarned(state, entry.id) || isAdded(state, entry.id)
  const open = [...entries, ...higher.filter(isOpen)]
  const added = open.filter((e) => isAdded(state, e.id)).length
  const earned = higher.filter((e) => isEarned(state, e.id) && !isAdded(state, e.id)).length
  const note = [
    `${open.length} spell${open.length === 1 ? '' : 's'}`,
    added > 0 ? `${added} added` : null,
    earned > 0 ? `${earned} earned` : null,
  ]
  // Each spell is followed by the tiers above it, as far as the first one not earned.
  const above = (id: string): HigherEntry[] =>
    higher.filter((e) => e.needs.spell === id).flatMap((e) => [e, ...(isOpen(e) ? above(e.id) : [])])
  return (
    <ShelfBook
      shelf="library"
      title={title}
      note={note.filter(Boolean).join(' · ')}
    >
      {children}
      {entries.flatMap((entry) => [
        <LibraryRow key={entry.id} entry={entry} />,
        ...above(entry.id).map((e) => <LibraryRow key={e.id} entry={e} locked={isOpen(e) ? undefined : e} />),
      ])}
    </ShelfBook>
  )
}

/** A spell to add, or one still to be earned, which says how. */
function LibraryRow({ entry, locked }: { entry: CatalogEntry; locked?: HigherEntry }) {
  const { state, dispatch } = useGame()
  const added = isAdded(state, entry.id)
  const tier = tierOf(entry.id)
  const done = locked ? daysTowards(state, locked) : 0
  const how = locked
    ? done > 0
      ? `${done} of ${locked.needs.times} days of the spell above`
      : `After ${locked.needs.times} days of the spell above`
    : null
  return (
    <div className={locked ? 'entry locked' : 'entry'}>
      <span className="book-body">
        <span className="pick-name">{entry.name}</span>
        {tier > 1 ? <span className="section-note">{[`Tier ${tier}`, how].filter(Boolean).join(' · ')}</span> : null}
      </span>
      {locked ? null : (
        <button
          className="btn small"
          disabled={added}
          aria-label={added ? `${entry.name} added` : `Add ${entry.name}`}
          onClick={() => dispatch({ type: 'addFromBook', catalogId: entry.id })}
        >
          {added ? 'Added' : 'Add'}
        </button>
      )}
    </div>
  )
}
