import { useState } from 'react'
import { findCantrip, freeSlots, getDay, isOpen, knownCantrips } from '../game/state'
import type { Collection, GameState } from '../game/types'
import { useGame } from '../store'
import { CheckIcon } from '../ui/icons'
import { count } from '../ui/count'
import { Sheet } from '../ui/Sheet'

/** What is in a combination, and which of its spells could still be prepared on a date. */
function partsOf(state: GameState, combination: Collection, date: string) {
  const planned = new Set(getDay(state, date).items.map((i) => i.spellId))
  const members = combination.members.flatMap((m) => {
    const spell = state.spells.find((s) => s.id === m.id)
    const name = spell?.name ?? findCantrip(state, m.id)?.name
    if (!name) return []
    const cantrip = m.kind === 'cantrip' || Boolean(spell?.learned)
    return [{ id: m.id, name, cantrip, planned: planned.has(m.id), open: spell !== undefined && isOpen(spell) && !planned.has(m.id) }]
  })
  const spells = members.filter((m) => !m.cantrip && m.open)
  const cantrips = members.filter((m) => m.cantrip)
  const cost = [count(spells.length, 'slot'), cantrips.length > 0 ? count(cantrips.length, 'cantrip') : null].filter(Boolean).join(' · ')
  return { members, spells, cost }
}

/** A saved sequence in the list of what to prepare, with what it costs. */
export function CombinationOffer({ combination, date }: { combination: Collection; date: string }) {
  const { state } = useGame()
  return (
    <details className="offer combination">
      <summary>
        <b>{combination.name}</b>
        <span className="section-note">{partsOf(state, combination, date).cost}</span>
      </summary>
      <Picks combination={combination} date={date} />
    </details>
  )
}

interface CombinationRowProps {
  combination: Collection
  date: string
  /** What the date is called, such as "today". */
  label: string
  onEdit: () => void
}

/** A combination in the Spellbook, prepared from its row like a spell. */
export function CombinationRow({ combination, date, label, onEdit }: CombinationRowProps) {
  const { state, dispatch } = useGame()
  const [open, setOpen] = useState(false)
  const { members, spells, cost } = partsOf(state, combination, date)
  return (
    <div className="book-row">
      <button className="book-open" onClick={() => setOpen(true)}>
        <span className="pick-name">{combination.name}</span>
        <span className="section-note">Combination{spells.length > 0 ? ` · ${cost}` : ''}</span>
      </button>
      {spells.length > 0 ? (
        <button
          className="btn small"
          aria-label={`Prepare ${combination.name} for ${label}`}
          // Without room for all of it, the sheet asks which spells to leave out.
          onClick={() => (spells.length <= freeSlots(state, date) ? dispatch({ type: 'prepareAll', date, spellIds: spells.map((s) => s.id) }) : setOpen(true))}
        >
          Prepare
        </button>
      ) : members.some((m) => m.planned) ? (
        <span className="on-today">{label === 'today' ? 'Today' : 'Tomorrow'} <CheckIcon /></span>
      ) : null}
      {open ? (
        <Sheet title={combination.name} subtitle={`For ${label}`} onClose={() => setOpen(false)}>
          <Picks combination={combination} date={date} onPrepared={() => setOpen(false)} />
          <button
            className="btn ghost wide gap-top"
            onClick={() => {
              setOpen(false)
              onEdit()
            }}
          >
            Edit combination
          </button>
        </Sheet>
      ) : null}
    </div>
  )
}

/** Everything in a combination. Any part of it can be left out. */
function Picks({ combination, date, onPrepared }: { combination: Collection; date: string; onPrepared?: () => void }) {
  const { state, dispatch } = useGame()
  const free = freeSlots(state, date)
  const known = new Set(knownCantrips(state).map((e) => e.cantripId))
  const { members, spells } = partsOf(state, combination, date)
  const [left, setLeft] = useState<string[] | null>(null)

  // What fits is picked to begin with, in order.
  const out = left ?? spells.slice(free).map((s) => s.id)
  const chosen = spells.filter((s) => !out.includes(s.id))

  return (
    <>
      <div className="checklist">
        {members.map((m) =>
          m.cantrip ? (
            <p className="section-note block" key={m.id}>
              {m.name}: {known.has(m.id) ? 'a cantrip, so no slot' : 'not one of your cantrips now'}
            </p>
          ) : m.open ? (
            <label key={m.id}>
              <input
                type="checkbox"
                checked={!out.includes(m.id)}
                disabled={out.includes(m.id) && chosen.length >= free}
                onChange={() => setLeft(out.includes(m.id) ? out.filter((id) => id !== m.id) : [...out, m.id])}
              />
              {m.name}
            </label>
          ) : (
            <p className="section-note block" key={m.id}>
              {m.name}: {m.planned ? 'already prepared' : 'archived or finished'}
            </p>
          ),
        )}
      </div>
      {spells.length > free ? (
        <p className="section-note block">
          It needs {count(spells.length, 'slot')} and {free > 0 ? `${free} ${free === 1 ? 'is' : 'are'} free. Choose which to prepare.` : 'none are free. Put a spell back to make room, or swap them in one at a time.'}
        </p>
      ) : null}
      <button
        className="btn small"
        disabled={chosen.length === 0 || chosen.length > free}
        onClick={() => {
          dispatch({ type: 'prepareAll', date, spellIds: chosen.map((s) => s.id) })
          setLeft(null)
          onPrepared?.()
        }}
      >
        Prepare {count(chosen.length, 'spell')}
      </button>
    </>
  )
}
