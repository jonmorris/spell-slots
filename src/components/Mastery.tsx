import { useState } from 'react'
import { MASTERY, canBeCantrip, masteryProgress, masteryReviews } from '../game/mastery'
import { practiceDates } from '../game/practice'
import { cantripInfo, cantripLimit, knownCantrips } from '../game/state'
import type { Spell } from '../game/types'
import { useGame } from '../store'
import { SpellEditor } from './SpellEditor'

export function Mastery() {
  const { state } = useGame()
  const [adjusting, setAdjusting] = useState<string | null>(null)
  const reviews = masteryReviews(state)
  const practised = state.spells
    .filter((s) => !s.archived && (s.recurrence.kind !== 'none' || s.learned))
    .map((s) => ({ spell: s, points: practiceDates(state, s.id).length }))
    .filter((p) => p.points > 0)
    .sort((a, b) => b.points - a.points)

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Mastery</h2>
      </div>
      {reviews.map((spell) => (
        <Review key={spell.id} spell={spell} onAdjust={() => setAdjusting(spell.id)} />
      ))}
      {practised.length === 0 ? <p className="empty-note">Repeating spells earn a practice point each time you do them.</p> : null}
      <dl className="facts">
        {practised.map(({ spell, points }) => (
          <div key={spell.id}>
            <dt>{spell.name}</dt>
            <dd>
              {points} practice point{points === 1 ? '' : 's'}
              {!spell.learned && !spell.eligibleOn && !spell.goal ? <Towards id={spell.id} /> : null}
              {spell.learned ? ' · cantrip' : spell.eligibleOn ? ' · can be a cantrip' : ''}
            </dd>
          </div>
        ))}
      </dl>
      {adjusting ? <SpellEditor spellId={adjusting} onClose={() => setAdjusting(null)} /> : null}
    </section>
  )
}

/** How far a spell is from being put up for review. */
function Towards({ id }: { id: string }) {
  const { state } = useGame()
  const { historyDays, completed, recent } = masteryProgress(state, id)
  const missing = [
    historyDays < MASTERY.historyDays ? `day ${historyDays} of ${MASTERY.historyDays}` : null,
    completed < MASTERY.completed ? `${completed} of ${MASTERY.completed} scheduled` : null,
    recent.done < recent.total * MASTERY.rate ? `${recent.done} of ${recent.total} lately` : null,
  ].filter(Boolean)
  return missing.length > 0 ? <span className="section-note block-note">{missing.join(' · ')}</span> : null
}

function Review({ spell, onAdjust }: { spell: Spell; onAdjust: () => void }) {
  const { dispatch } = useGame()
  const [learning, setLearning] = useState(false)
  const answer = (value: 'keep' | 'adjust' | 'later') => dispatch({ type: 'answerMastery', spellId: spell.id, answer: value })

  return (
    <div className="card" role="group" aria-label={`Review ${spell.name}`}>
      <h3 className="card-title">{spell.name}</h3>
      <p className="day-sub">Does this still take effort to start?</p>
      {learning ? (
        <Learn spell={spell} onCancel={() => setLearning(false)} />
      ) : (
        <div className="card-actions">
          <button className="btn small" onClick={() => answer('keep')}>Keep as spell</button>
          <button
            className="btn small"
            onClick={() => {
              answer('adjust')
              onAdjust()
            }}
          >
            Adjust
          </button>
          {canBeCantrip(spell) ? (
            <button className="btn small" onClick={() => setLearning(true)}>Learn as cantrip</button>
          ) : null}
          <button className="btn ghost small" onClick={() => answer('later')}>Later</button>
        </div>
      )}
    </div>
  )
}

function Learn({ spell, onCancel }: { spell: Spell; onCancel: () => void }) {
  const { state, dispatch } = useGame()
  const [minimum, setMinimum] = useState(spell.fallback)
  const [confirmed, setConfirmed] = useState(false)
  const [replace, setReplace] = useState('')
  const known = knownCantrips(state)
  const full = known.length >= cantripLimit(state)
  const ready = minimum.trim() !== '' && confirmed && (!full || replace !== '')

  return (
    <>
      <div className="field">
        <label htmlFor={`minimum-${spell.id}`}>The least you do each time</label>
        <input
          id={`minimum-${spell.id}`}
          type="text"
          value={minimum}
          onChange={(e) => setMinimum(e.target.value)}
          placeholder="Read one page"
        />
      </div>
      <label className="confirm">
        <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
        It's small, and I can tell when it's done
      </label>
      {full ? (
        <div className="field">
          <label htmlFor={`replace-${spell.id}`}>Your cantrips are full. Swap out</label>
          <select id={`replace-${spell.id}`} value={replace} onChange={(e) => setReplace(e.target.value)}>
            <option value="">Choose one</option>
            {known.map((e) => (
              <option key={e.cantripId} value={e.cantripId}>{cantripInfo(state, e)?.name}</option>
            ))}
          </select>
        </div>
      ) : null}
      <div className="card-actions">
        <button
          className="btn primary small"
          disabled={!ready}
          onClick={() => dispatch({ type: 'learnCantrip', spellId: spell.id, minimum, replace: full ? replace : undefined })}
        >
          Learn
        </button>
        {full ? (
          <button
            className="btn small"
            onClick={() => dispatch({ type: 'saveMastery', spellId: spell.id })}
          >
            Save for when there's room
          </button>
        ) : null}
        <button className="btn ghost small" onClick={onCancel}>Back</button>
      </div>
    </>
  )
}
