import { useState } from 'react'
import { addDays, formatDay } from '../game/date'
import { getDay, isOpen, planLimit } from '../game/state'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { SpellPicker } from './SpellPicker'

/** Pencils spells in for the next seven days. Nothing is prepared until that day is. */
export function WeekSheet({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame()
  const [adding, setAdding] = useState<string | null>(null)
  const spells = state.spells.filter((s) => isOpen(s) && !s.doneOn)

  return (
    <Sheet
      title="Plan the week"
      subtitle="These are only pencilled in. You confirm them when you prepare each day."
      onClose={onClose}
      footer={
        <button className="btn primary wide gap-top" onClick={onClose}>
          Done
        </button>
      }
    >
      {Array.from({ length: 7 }, (_, i) => addDays(state.today, i)).map((date) => {
        const prepared = getDay(state, date).items
        const pencilled = (state.tentative[date] ?? []).flatMap((id) => spells.find((s) => s.id === id) ?? [])
        const label = formatDay(date, state.today)
        const taken = new Set([...prepared.map((i) => i.spellId), ...pencilled.map((s) => s.id)])
        return (
          <section className="planned" key={date} aria-label={label}>
            <div className="planned-row">
              <b>{label}</b>
              <span className="section-note">
                {prepared.length + pencilled.length} of {planLimit(state)}
              </span>
            </div>
            {prepared.map((i) => (
              <div className="planned-row" key={i.id}>
                <span>{i.name}</span>
                <span className="section-note">Prepared</span>
              </div>
            ))}
            {pencilled.map((s) => (
              <div className="planned-row" key={s.id}>
                <span>{s.name}</span>
                <button
                  className="slot-drop"
                  aria-label={`Remove ${s.name} from ${label}`}
                  onClick={() => dispatch({ type: 'pencil', date, spellId: s.id, on: false })}
                >
                  ×
                </button>
              </div>
            ))}
            <button className="btn small" aria-label={`Add a spell to ${label}`} onClick={() => setAdding(date)}>
              Add a spell
            </button>
            {adding === date ? (
              <SpellPicker
                title={`Pencil in for ${label.replace(/^To/, 'to')}`}
                spells={spells.filter((s) => !prepared.some((i) => i.spellId === s.id))}
                picked={pencilled.map((s) => s.id)}
                onPick={(id) => dispatch({ type: 'pencil', date, spellId: id, on: !taken.has(id) })}
                onClose={() => setAdding(null)}
              />
            ) : null}
          </section>
        )
      })}
    </Sheet>
  )
}
