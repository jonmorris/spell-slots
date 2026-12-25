import { useState, type ReactNode } from 'react'
import { CheckIcon } from '../ui/icons'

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
}

interface PickListProps {
  groups: PickGroup[]
  /** Names the search box, such as "Find a spell". */
  label: string
  /** Lets the player use what they typed as something new. */
  create?: { label: (name: string) => string; onCreate: (name: string) => void }
}

/**
 * The one way to choose spells, wherever that happens. A row keeps its place when
 * it is picked and shows a tick, and one box both finds and adds.
 */
export function PickList({ groups, label, create }: PickListProps) {
  const [text, setText] = useState('')
  const query = text.trim().toLowerCase()
  const shown = groups
    .map((g) => ({ ...g, rows: g.rows.filter((r) => r.name.toLowerCase().includes(query)) }))
    .filter((g) => g.rows.length > 0)
  const exact = groups.some((g) => g.rows.some((r) => r.name.toLowerCase() === query))
  const offer = create && query !== '' && !exact ? create : null

  return (
    <div className="pick-list">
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
      {shown.length === 0 && !offer ? <p className="empty-note gap-top">{query ? 'Nothing matches.' : 'Nothing to choose from yet.'}</p> : null}
      {shown.map((group, i) => (
        <section className="pick-group" key={group.title ?? i}>
          {group.title ? <h3 className="section-title">{group.title}</h3> : null}
          {group.rows.map((row) => (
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
          ))}
        </section>
      ))}
    </div>
  )
}
