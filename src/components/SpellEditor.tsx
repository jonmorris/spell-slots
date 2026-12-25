import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { LADDERS, MAX_TIERS } from '../game/config'
import { daysInMonth, keyToDate } from '../game/date'
import { freeSlots } from '../game/state'
import type { Recurrence } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { DayPicker } from './SpellbookView'
import { TierPicker } from './TierPicker'

/** One entry per line, without blanks or repeats. */
export const lines = (text: string) => [...new Set(text.split('\n').map((l) => l.trim()).filter(Boolean))]

const KINDS: [Recurrence['kind'], string][] = [
  ['none', 'Once'],
  ['daily', 'Daily'],
  ['weekly', 'Weekly'],
  ['monthly', 'Monthly'],
  ['yearly', 'Yearly'],
]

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
  const [checklist, setChecklist] = useState((spell?.checklist ?? []).join('\n'))
  const [tierText, setTierText] = useState((spell?.tiers ?? []).join('\n'))
  const [cue, setCue] = useState(spell?.cue ?? '')
  const [fallback, setFallback] = useState(spell?.fallback ?? '')
  const [target, setTarget] = useState(spell?.target ?? 1)
  const [adds, setAdds] = useState(spell?.goal != null)
  const [goal, setGoal] = useState({
    total: String(spell?.goal?.total ?? ''),
    start: String(spell?.goal?.start ?? 0),
    unit: spell?.goal?.unit ?? 'pages',
    session: String(spell?.goal?.session ?? ''),
  })
  const [confirming, setConfirming] = useState(false)

  const goals = abilityOn(state, 'goals')
  const numbers = { total: Number(goal.total), start: Number(goal.start), session: Number(goal.session) }
  const goalValid =
    numbers.total > 0 && numbers.session > 0 && numbers.start >= 0 && numbers.start < numbers.total && goal.unit.trim() !== ''
  const blocked = !name.trim() || (goals && adds && !goalValid)
  const customisable = !adds && !spell?.ladder && abilityOn(state, 'ladders')
  const tiers = spell?.ladder ? LADDERS[spell.ladder].targets : customisable ? lines(tierText) : []

  const save = (prepare = false) => {
    if (blocked) return
    const fields = { name: name.trim(), notes, due: due || null, recurrence, checklist: lines(checklist), cue, fallback, target: tiers.length > 0 ? Math.min(target, tiers.length) : target }
    // Tiers hidden by a switched-off ability are left as they are.
    const all = customisable ? { ...fields, tiers: tiers.length > 0 ? tiers : null } : fields
    const finishedOn = spell?.goal?.finishedOn ?? null
    const whole = goals ? { ...all, goal: adds ? { ...numbers, unit: goal.unit.trim(), finishedOn } : null } : all
    if (spell) dispatch({ type: 'updateSpell', id: spell.id, patch: whole })
    else dispatch({ type: 'addSpell', spell: whole, prepare: prepare ? state.today : undefined })
    onClose()
  }

  const chooseKind = (kind: Recurrence['kind']) => {
    const today = keyToDate(state.today)
    if (kind === 'weekly') setRecurrence({ kind, days: [today.getDay()] })
    else if (kind === 'monthly') setRecurrence({ kind, day: today.getDate() })
    else if (kind === 'yearly') setRecurrence({ kind, month: today.getMonth() + 1, day: today.getDate() })
    else setRecurrence({ kind })
  }

  // Decided once, so typing in it never folds it away.
  const [extras] = useState(
    () => spell !== null && Boolean(spell.notes || spell.cue || spell.fallback || spell.checklist.length || spell.goal || spell.tiers),
  )
  const room = !spell && freeSlots(state, state.today) > 0

  return (
    <Sheet
      title={spell ? 'Edit spell' : 'New spell'}
      onClose={onClose}
      footer={
        <div className="sheet-actions">
          <button className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          {room ? (
            <button className="btn grow" onClick={() => save(true)} disabled={blocked || tiers.length > MAX_TIERS}>
              Save for today
            </button>
          ) : null}
          <button className="btn primary grow" onClick={() => save()} disabled={blocked || tiers.length > MAX_TIERS}>
            Save
          </button>
        </div>
      }
    >
      <div className="field">
        <label htmlFor="spell-name">Name</label>
        <input id="spell-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Call the dentist" />
      </div>
      <div className="field">
        <span className="field-label">How often</span>
        <div className="day-picker" role="group" aria-label="How often">
          {KINDS.map(([kind, label]) => (
            <button type="button" className="chip" key={kind} aria-pressed={recurrence.kind === kind} onClick={() => chooseKind(kind)}>
              {label}
            </button>
          ))}
        </div>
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
        {recurrence.kind === 'yearly' ? (
          <div className="inline-add">
            <select
              aria-label="Month"
              value={recurrence.month}
              onChange={(e) => {
                const month = Number(e.target.value)
                // 2000 was a leap year, so 29 February can be chosen.
                setRecurrence({ ...recurrence, month, day: Math.min(recurrence.day, daysInMonth(2000, month)) })
              }}
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {new Date(2000, i, 1).toLocaleDateString(undefined, { month: 'long' })}
                </option>
              ))}
            </select>
            <select
              aria-label="Day of the month"
              value={recurrence.day}
              onChange={(e) => setRecurrence({ ...recurrence, day: Number(e.target.value) })}
            >
              {Array.from({ length: daysInMonth(2000, recurrence.month) }, (_, i) => (
                <option key={i} value={i + 1}>{i + 1}</option>
              ))}
            </select>
          </div>
        ) : null}
      </div>
      {recurrence.kind === 'none' || due ? (
        <div className="field">
          <label htmlFor="spell-due">Due date (optional)</label>
          <input id="spell-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </div>
      ) : null}
      {!adds && tiers.length > 0 ? (
        <TierPicker label="How much each time" tiers={tiers} value={target} onChange={setTarget} />
      ) : null}
      <details className="more" open={extras}>
        <summary>More options</summary>
        <div className="field">
          <label htmlFor="spell-notes">Notes</label>
          <textarea id="spell-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What does done look like?" />
        </div>
        <div className="field">
          <label htmlFor="spell-cue">When you usually do it</label>
          <input id="spell-cue" type="text" value={cue} onChange={(e) => setCue(e.target.value)} placeholder="After dinner" />
        </div>
        <div className="field">
          <label htmlFor="spell-fallback">Smaller version</label>
          <input id="spell-fallback" type="text" value={fallback} onChange={(e) => setFallback(e.target.value)} placeholder="For days when the full thing is too much" />
        </div>
        {['weekly', 'monthly', 'yearly'].includes(recurrence.kind) ? (
          <div className="field">
            <label htmlFor="spell-checklist">Things to get ready first</label>
            <textarea
              id="spell-checklist"
              value={checklist}
              onChange={(e) => setChecklist(e.target.value)}
              placeholder={'One per line (optional)'}
            />
          </div>
        ) : null}
        {goals ? (
          <label className="confirm">
            <input type="checkbox" checked={adds} onChange={(e) => setAdds(e.target.checked)} />
            Takes several days
          </label>
        ) : null}
        {goals && adds ? (
          <div className="goal-fields">
            {(
              [
                ['total', 'In total', 'number'],
                ['unit', 'Counted in', 'text'],
                ['start', 'Done so far', 'number'],
                ['session', 'Each session', 'number'],
              ] as const
            ).map(([key, label, type]) => (
              <div className="field" key={key}>
                <label htmlFor={`goal-${key}`}>{label}</label>
                <input
                  id={`goal-${key}`}
                  type={type}
                  min={0}
                  value={goal[key]}
                  onChange={(e) => setGoal({ ...goal, [key]: e.target.value })}
                />
              </div>
            ))}
          </div>
        ) : null}
        {customisable ? (
          <div className="field">
            <label htmlFor="spell-tiers">Tiers, easiest first</label>
            <textarea
              id="spell-tiers"
              value={tierText}
              onChange={(e) => setTierText(e.target.value)}
              placeholder={'One per line, up to nine (optional)\n10 minutes\n20 minutes'}
            />
            {tiers.length > MAX_TIERS ? <p className="section-note block">Nine tiers at most. There are {tiers.length}.</p> : null}
            {spell && spell.pastTiers.length > 0 ? (
              <details className="log">
                <summary>Earlier ladders</summary>
                {spell.pastTiers.map((past, i) => (
                  <p className="section-note block" key={i}>Until {past.until}: {past.tiers.join(', ')}</p>
                ))}
              </details>
            ) : null}
          </div>
        ) : null}
      </details>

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
