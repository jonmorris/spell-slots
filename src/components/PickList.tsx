import { count } from '../ui/count'
import { useState, type ReactNode } from 'react'
import { CheckIcon } from '../ui/icons'
import { KindPicker } from './KindPicker'

export interface PickRow {
  id: string
  name: string
  note?: string
  on?: boolean
  disabled?: boolean
  /** Shown under the row, outside its button. */
  below?: ReactNode
  onPick: () => void
}

export interface PickGroup {
  title?: string
  rows: PickRow[]
  /** Starts closed, showing only its title. A search still looks inside. */
  folded?: boolean
  /** Folded groups with the same heading sit together under it. */
  heading?: string
  /** Beside the title while it can fold. How many spells, if left out. */
  note?: string
}

interface PickListProps {
  groups: PickGroup[]
  /** Names the search box, such as "Find a spell". */
  label: string
  /**
   * Lets the player use what they typed as something new. The box stays away until
   * they ask for it, so a phone's keyboard never covers the choices by itself.
   */
  create?: {
    open: boolean
    text: string
    onText: (text: string) => void
    label: (name: string) => string
    onCreate: (name: string) => void
    /** Offers a ward as well as a spell. */
    kind?: { ward: boolean; onChange: (ward: boolean) => void }
  }
}

/**
 * What the player typed but hasn't added, for a button that moves on without losing it.
 * Text that matches a choice may only be a search, so it doesn't count.
 */
export function unsaved(text: string, groups: PickGroup[]) {
  const name = text.trim()
  return name && !groups.some((g) => g.rows.some((r) => r.name.toLowerCase().includes(name.toLowerCase()))) ? name : null
}

/** Past this many rows, a list with nothing to add gets a search box. */
const MANY = 10

/**
 * The one way to choose spells, wherever that happens. A row keeps its place when
 * it is picked and shows a tick. The box for something new also finds what is there.
 */
export function PickList({ groups, label, create }: PickListProps) {
  const [search, setSearch] = useState('')
  const [unfolded, setUnfolded] = useState<string[]>([])
  const text = create ? create.text : search
  const setText = create ? create.onText : setSearch
  const boxed = create ? create.open : groups.reduce((n, g) => n + g.rows.length, 0) > MANY
  const query = boxed ? text.trim().toLowerCase() : ''
  const shown = groups
    .map((g) => ({ ...g, rows: g.rows.filter((r) => r.name.toLowerCase().includes(query)) }))
    .filter((g) => g.rows.length > 0)
  const exact = groups.some((g) => g.rows.some((r) => r.name.toLowerCase() === query))
  const offer = create && query !== '' && !exact ? create : null

  const toggle = (title: string) => setUnfolded(unfolded.includes(title) ? unfolded.filter((t) => t !== title) : [...unfolded, title])

  const draw = (row: PickRow) => (
    <div key={row.id}>
      <button className="pick-row" type="button" aria-pressed={Boolean(row.on)} disabled={row.disabled} onClick={row.onPick}>
        <span className="pick-mark">{row.on ? <CheckIcon /> : null}</span>
        <span className="book-body">
          <span className="pick-name">{row.name}</span>
          {row.note ? <span className="section-note">{row.note}</span> : null}
        </span>
      </button>
      {row.below}
    </div>
  )

  return (
    <div className="pick-list">
      {boxed && create?.kind ? <KindPicker {...create.kind} /> : null}
      {boxed ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!offer) return
            offer.onCreate(text.trim())
            setText('')
          }}
        >
          <input
            className="pick-search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus={create !== undefined}
            placeholder={label}
            aria-label={label}
            enterKeyHint={create ? 'done' : 'search'}
          />
          {offer ? (
            <button className="pick-row pick-new" type="submit">
              <span className="pick-mark" aria-hidden="true">+</span>
              <span className="book-body">{offer.label(text.trim())}</span>
            </button>
          ) : null}
        </form>
      ) : null}
      {shown.length === 0 && !offer ? <p className="empty-note gap-top">{query ? 'Nothing matches.' : 'Nothing to choose from yet.'}</p> : null}
      {shown.map((group, i) =>
        group.folded && group.title && query === '' ? (
          <section className="pick-group" key={group.title}>
            {group.heading && group.heading !== shown[i - 1]?.heading ? <h3 className="section-title">{group.heading}</h3> : null}
            <button className="pick-fold" type="button" aria-expanded={unfolded.includes(group.title)} onClick={() => toggle(group.title!)}>
              <span className="pick-name">{group.title}</span>
              <span className="section-note">{group.note ?? count(group.rows.length, 'spell')}</span>
            </button>
            {unfolded.includes(group.title) ? group.rows.map(draw) : null}
          </section>
        ) : (
          <section className="pick-group" key={group.title ?? i}>
            {group.title ? <h3 className="section-title">{group.title}</h3> : null}
            {group.rows.map(draw)}
          </section>
        ),
      )}
    </div>
  )
}
