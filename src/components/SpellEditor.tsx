import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { MAX_TIERS } from '../game/config'
import { formatDay } from '../game/date'
import { freeSlots, getDay } from '../game/state'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { Keep } from '../ui/Still'
import { KindPicker } from './KindPicker'
import { TierPicker } from './TierPicker'

/** One entry per line, without blanks or repeats. */
export const lines = (text: string) => [...new Set(text.split('\n').map((l) => l.trim()).filter(Boolean))]

interface Props {
  /** The spell being edited, or null to create a new one. */
  spellId: string | null
  /** What a new one is to begin with. */
  startAsWard?: boolean
  onClose: () => void
}

export function SpellEditor({ spellId, startAsWard = false, onClose }: Props) {
  const { state, dispatch } = useGame()
  const spell = state.spells.find((s) => s.id === spellId) ?? null
  const [name, setName] = useState(spell?.name ?? '')
  const [notes, setNotes] = useState(spell?.notes ?? '')
  const [due, setDue] = useState(spell?.due ?? '')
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
  const [ward, setWard] = useState(spell?.ward ?? startAsWard)
  const [confirming, setConfirming] = useState(false)

  const goals = abilityOn(state, 'goals')
  const numbers = { total: Number(goal.total), start: Number(goal.start), session: Number(goal.session) }
  const goalValid =
    numbers.total > 0 && numbers.session > 0 && numbers.start >= 0 && numbers.start < numbers.total && goal.unit.trim() !== ''
  const blocked = !name.trim() || (goals && adds && !goalValid)
  const customisable = !adds && !ward && abilityOn(state, 'ladders')
  const tiers = customisable ? lines(tierText) : []

  const save = (prepare = false) => {
    if (blocked) return
    const fields = { name: name.trim(), notes, due: due || null, checklist: lines(checklist), cue, fallback, target: tiers.length > 0 ? Math.min(target, tiers.length) : target }
    // Tiers hidden by a switched-off ability are left as they are.
    const all = customisable ? { ...fields, tiers: tiers.length > 0 ? tiers : null } : fields
    const finishedOn = spell?.goal?.finishedOn ?? null
    const doing = goals ? { ...all, goal: adds ? { ...numbers, unit: goal.unit.trim(), finishedOn } : null } : all
    // What only makes sense for something you do is cleared from a ward.
    const whole = ward ? { name: fields.name, notes, ward, due: null, checklist: [], cue: '', fallback: '', tiers: null } : { ...doing, ward }
    if (spell) dispatch({ type: 'updateSpell', id: spell.id, patch: whole })
    else dispatch({ type: 'addSpell', spell: whole, prepare: prepare ? state.today : undefined })
    onClose()
  }

  // Decided once, so typing in it never folds it away.
  const [extras] = useState(
    () => spell !== null && Boolean(spell.notes || spell.cue || spell.fallback || spell.checklist.length || spell.goal || spell.tiers),
  )
  const room = !spell && freeSlots(state, state.today) > 0 && !getDay(state, state.today).rest

  return (
    <Sheet
      title={`${spell ? 'Edit' : 'New'} ${ward ? 'ward' : 'spell'}`}
      onClose={onClose}
      footer={
        <div className="sheet-actions">
          <button className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          {room ? (
            <button className="btn grow" onClick={() => save(true)} disabled={blocked || tiers.length > MAX_TIERS}>
              Save and prepare
            </button>
          ) : null}
          <button className="btn primary grow" onClick={() => save()} disabled={blocked || tiers.length > MAX_TIERS}>
            Save
          </button>
        </div>
      }
    >
      {/* A multi-day spell, a cantrip or one from the skill tree keeps its kind. */}
      <Keep>{spell?.goal || spell?.learned || spell?.catalogId || adds ? null : <KindPicker ward={ward} onChange={setWard} />}</Keep>
      <div className="field">
        <label htmlFor="spell-name">Name</label>
        <input id="spell-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={ward ? 'No alcohol' : 'Call the dentist'} />
      </div>
      {ward && !spell ? <p className="section-note block">Want ideas? The Wards branch of the skill tree has some.</p> : null}
      {ward ? (
        <div className="field">
          <label htmlFor="ward-notes">Notes (optional)</label>
          <textarea id="ward-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What counts, and what doesn’t" />
        </div>
      ) : <>
      <div className="field">
        <label htmlFor="spell-due">Due date (optional)</label>
        <input id="spell-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </div>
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
        <div className="field">
          <label htmlFor="spell-checklist">Things to get ready first</label>
          <textarea
            id="spell-checklist"
            value={checklist}
            onChange={(e) => setChecklist(e.target.value)}
            placeholder={'One per line (optional)'}
          />
        </div>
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
              placeholder={'One per line, up to 9 (optional)\n10 minutes\n20 minutes'}
            />
            {tiers.length > MAX_TIERS ? <p className="section-note block">You can have up to {MAX_TIERS} tiers. This has {tiers.length}.</p> : null}
            {spell && spell.pastTiers.length > 0 ? (
              <details className="log">
                <summary>Earlier tiers</summary>
                {spell.pastTiers.map((past, i) => (
                  <p className="section-note block" key={i}>Until {formatDay(past.until, state.today)}: {past.tiers.join(', ')}</p>
                ))}
              </details>
            ) : null}
          </div>
        ) : null}
        {/* Under the box it is made from, so typing there moves nothing above it. */}
        {tiers.length > 0 ? <TierPicker label="How much each time" tiers={tiers} value={target} onChange={setTarget} /> : null}
      </details>
      </>}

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
              Delete {ward ? 'ward' : 'spell'}
            </button>
          )}
        </div>
      ) : null}
    </Sheet>
  )
}
