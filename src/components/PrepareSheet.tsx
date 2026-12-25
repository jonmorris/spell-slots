import { abilityOn } from '../game/abilities'
import { formatDay, formatLong } from '../game/date'
import { freeSlots, getDay, newId, planLimit, suggestedTarget, suggestions, targetLabel } from '../game/state'
import type { Spell } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { Checklist } from './Checklist'
import { CombinationOffer } from './CombinationOffer'
import { InlineAdd } from './TodayView'

const GROUPS = [
  ['tentative', 'Planned for this day'],
  ['campaigns', 'Next in your campaigns'],
  ['rituals', 'Rituals due'],
  ['due', 'Due'],
  ['recurring', 'Recurring'],
  ['unfinished', 'Unfinished'],
  ['rest', 'Spellbook'],
] as const

export function PrepareSheet({ date, onClose }: { date: string; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const items = getDay(state, date).items
  const free = freeSlots(state, date)
  const offered = suggestions(state, date)

  return (
    <Sheet
      title={`Prepare ${formatDay(date, state.today).toLowerCase()}`}
      subtitle={`${formatLong(date)}. ${free} of ${planLimit(state)} slot${planLimit(state) === 1 ? '' : 's'} free.`}
      onClose={onClose}
      footer={
        <button className="btn primary wide gap-top" onClick={onClose}>
          Done
        </button>
      }
    >
      {items.map((item) => (
        <div className="planned" key={item.id}>
          <div className="planned-row">
            <b>{item.name}</b>
            {item.done ? (
              <span className="section-note">Cast</span>
            ) : (
              <button className="slot-drop" aria-label={`Remove ${item.name}`} onClick={() => dispatch({ type: 'unprepare', date, itemId: item.id })}>
                ×
              </button>
            )}
          </div>
          {item.done ? null : (
            <input
              className="cue"
              value={item.cue}
              placeholder="When? After dinner (optional)"
              aria-label={`Cue for ${item.name}`}
              onChange={(e) => dispatch({ type: 'setCue', date, itemId: item.id, cue: e.target.value })}
            />
          )}
          {item.done ? null : <Checklist item={item} date={date} />}
        </div>
      ))}

      <InlineAdd
        label="Add something new"
        onAdd={(name) => dispatch({ type: 'addSpell', id: newId(), spell: { name }, prepare: free > 0 ? date : undefined })}
      />

      {abilityOn(state, 'combinations')
        ? state.combinations.map((c) => <CombinationOffer key={c.id} combination={c} date={date} />)
        : null}

      {GROUPS.map(([key, title]) =>
        offered[key].length === 0 ? null : (
          <section className="section" key={key}>
            <div className="section-head">
              <h3 className="section-title">{title}</h3>
            </div>
            {offered[key].map((spell) => (
              <Offer key={spell.id} spell={spell} date={date} full={free === 0} />
            ))}
          </section>
        ),
      )}
    </Sheet>
  )
}

function Offer({ spell, date, full }: { spell: Spell; date: string; full: boolean }) {
  const { state, dispatch } = useGame()
  const next = suggestedTarget(state, spell)
  const meta = [targetLabel(state, spell), spell.due ? `due ${formatDay(spell.due, state.today).toLowerCase()}` : null]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="offer">
      <button className="book-entry" disabled={full} onClick={() => dispatch({ type: 'prepare', date, spellId: spell.id })}>
        <span className="book-body">
          <span className="book-name">{spell.name}</span>
          {meta ? <span className="book-meta section-note">{meta}</span> : null}
        </span>
      </button>
      {next ? (
        <div className="offer-next">
          <span className="section-note">Try {targetLabel(state, spell, next)}?</span>
          <button className="btn small" onClick={() => dispatch({ type: 'updateSpell', id: spell.id, patch: { target: next } })}>
            Raise
          </button>
          <button className="btn ghost small" onClick={() => dispatch({ type: 'updateSpell', id: spell.id, patch: { declinedTarget: next } })}>
            Keep
          </button>
        </div>
      ) : null}
    </div>
  )
}
