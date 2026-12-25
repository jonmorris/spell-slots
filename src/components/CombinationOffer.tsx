import { useState } from 'react'
import { cantripById } from '../game/catalog'
import { freeSlots, getDay, isOpen } from '../game/state'
import type { Collection } from '../game/types'
import { useGame } from '../store'

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** A saved sequence, with what it costs. Any part of it can be left out. */
export function CombinationOffer({ combination, date }: { combination: Collection; date: string }) {
  const { state, dispatch } = useGame()
  const free = freeSlots(state, date)
  const planned = new Set(getDay(state, date).items.map((i) => i.spellId))
  const known = new Set(state.cantrips.filter((e) => e.endsOn === null).map((e) => e.cantripId))

  const members = combination.members.flatMap((m) => {
    const spell = state.spells.find((s) => s.id === m.id)
    const name = spell?.name ?? cantripById(m.id)?.name
    if (!name) return []
    const cantrip = m.kind === 'cantrip' || Boolean(spell?.learned)
    return [{ id: m.id, name, cantrip, open: spell !== undefined && isOpen(spell) && !spell.doneOn && !planned.has(m.id) }]
  })
  const spells = members.filter((m) => !m.cantrip && m.open)
  const cantrips = members.filter((m) => m.cantrip)
  const [left, setLeft] = useState<string[] | null>(null)

  // What fits is picked to begin with, in order.
  const out = left ?? spells.slice(free).map((s) => s.id)
  const chosen = spells.filter((s) => !out.includes(s.id))

  return (
    <details className="offer combination">
      <summary>
        <b>{combination.name}</b>
        <span className="section-note">
          {[count(spells.length, 'slot'), cantrips.length > 0 ? count(cantrips.length, 'cantrip') : null].filter(Boolean).join(' · ')}
        </span>
      </summary>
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
              {m.name}: {planned.has(m.id) ? 'already prepared' : 'done'}
            </p>
          ),
        )}
      </div>
      {spells.length > free ? (
        <p className="section-note block">
          It needs {count(spells.length, 'slot')} and {free} {free === 1 ? 'is' : 'are'} free. Choose which to prepare.
        </p>
      ) : null}
      <button
        className="btn small"
        disabled={chosen.length === 0 || chosen.length > free}
        onClick={() => {
          dispatch({ type: 'prepareAll', date, spellIds: chosen.map((s) => s.id) })
          setLeft(null)
        }}
      >
        Prepare {count(chosen.length, 'spell')}
      </button>
    </details>
  )
}
