import { useState } from 'react'
import { LADDERS } from '../game/config'
import { keyToDate } from '../game/date'
import type { Recurrence } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { DayPicker } from './SpellbookView'

interface Props {
  /** The spell being edited, or null to create a new one. */
  spellId: string | null
  onClose: () => void
}

export function SpellEditor({ spellId, onClose }: Props) {
  const { state, dispatch } = useGame()
  const spell = state.spells.find((s) => s.id === spellId) ?? null
  const [name, setName] = useState(spell?.name ?? '')
  const [notes, setNotes] = useState(spell?.notes ?? '')
  const [due, setDue] = useState(spell?.due ?? '')
  const [recurrence, setRecurrence] = useState<Recurrence>(spell?.recurrence ?? { kind: 'none' })
  const [cue, setCue] = useState(spell?.cue ?? '')
  const [fallback, setFallback] = useState(spell?.fallback ?? '')
  const [target, setTarget] = useState(spell?.target ?? 1)
  const [confirming, setConfirming] = useState(false)

  const save = () => {
    if (!name.trim()) return
    const fields = { name: name.trim(), notes, due: due || null, recurrence, cue, fallback, target }
    if (spell) dispatch({ type: 'updateSpell', id: spell.id, patch: fields })
    else dispatch({ type: 'addSpell', spell: fields })
    onClose()
  }

  const chooseKind = (kind: Recurrence['kind']) => {
    const today = keyToDate(state.today)
    if (kind === 'weekly') setRecurrence({ kind, days: [today.getDay()] })
    else if (kind === 'monthly') setRecurrence({ kind, day: today.getDate() })
    else setRecurrence({ kind })
  }

  return (
    <Sheet
      title={spell ? 'Edit spell' : 'New spell'}
      onClose={onClose}
      footer={
        <div className="sheet-actions">
          <button className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary grow" onClick={save} disabled={!name.trim()}>
            {spell ? 'Save' : 'Add to spellbook'}
          </button>
        </div>
      }
    >
      <div className="field">
        <label htmlFor="spell-name">Name</label>
        <input id="spell-name" type="text" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      {spell?.ladder ? (
        <div className="field">
          <label htmlFor="spell-target">Usual target</label>
          <select id="spell-target" value={target} onChange={(e) => setTarget(Number(e.target.value))}>
            {LADDERS[spell.ladder].targets.map((t, i) => (
              <option key={t} value={i + 1}>{t}</option>
            ))}
          </select>
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="spell-notes">Notes</label>
        <textarea id="spell-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What does done look like?" />
      </div>
      <div className="field">
        <label htmlFor="spell-due">Due date</label>
        <input id="spell-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="spell-repeat">Repeats</label>
        <select id="spell-repeat" value={recurrence.kind} onChange={(e) => chooseKind(e.target.value as Recurrence['kind'])}>
          <option value="none">Never</option>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
        </select>
        {recurrence.kind === 'weekly' ? (
          <DayPicker days={recurrence.days} onChange={(days) => setRecurrence({ kind: 'weekly', days })} />
        ) : null}
        {recurrence.kind === 'monthly' ? (
          <input
            type="number"
            min={1}
            max={31}
            aria-label="Day of the month"
            value={recurrence.day}
            onChange={(e) => setRecurrence({ kind: 'monthly', day: Math.min(31, Math.max(1, Number(e.target.value) || 1)) })}
          />
        ) : null}
      </div>
      <div className="field">
        <label htmlFor="spell-cue">Time or cue</label>
        <input id="spell-cue" type="text" value={cue} onChange={(e) => setCue(e.target.value)} placeholder="After dinner" />
      </div>
      <div className="field">
        <label htmlFor="spell-fallback">Smaller version</label>
        <input id="spell-fallback" type="text" value={fallback} onChange={(e) => setFallback(e.target.value)} />
      </div>

      {spell ? (
        <div className="danger-zone">
          <button
            className="btn ghost small"
            onClick={() => {
              dispatch({ type: 'updateSpell', id: spell.id, patch: { archived: !spell.archived } })
              onClose()
            }}
          >
            {spell.archived ? 'Restore' : 'Archive'}
          </button>
          {confirming ? (
            <>
              <button
                className="btn danger small"
                onClick={() => {
                  dispatch({ type: 'deleteSpell', id: spell.id })
                  onClose()
                }}
              >
                Delete forever
              </button>
              <button className="btn ghost small" onClick={() => setConfirming(false)}>
                Keep it
              </button>
            </>
          ) : (
            <button className="btn ghost small" onClick={() => setConfirming(true)}>
              Delete spell
            </button>
          )}
        </div>
      ) : null}
    </Sheet>
  )
}
