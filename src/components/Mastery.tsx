import { useState } from 'react'
import { addDays, formatDate } from '../game/date'
import { isEligible, MASTERY, masteryProgress, masteryReviews } from '../game/mastery'
import { cantripInfo, cantripLimit, knownCantrips } from '../game/state'
import type { GameState, Spell } from '../game/types'
import { useGame } from '../store'
import { count } from '../ui/count'
import { Select } from '../ui/Select'
import { Sheet } from '../ui/Sheet'
import { SpellEditor } from './SpellEditor'

/** The spells asking whether they still take effort. */
export function MasteryReviews() {
  const { state } = useGame()
  const [adjusting, setAdjusting] = useState<string | null>(null)
  const [answering, setAnswering] = useState<string | null>(null)
  const waiting = masteryReviews(state)
  const asked = waiting.find((s) => s.id === answering)
  return (
    <>
      {waiting.map((spell) => (
        <div className="ask" role="group" aria-label={`Review ${spell.name}`} key={spell.id}>
          <p>Does “{spell.name}” still take effort to start?</p>
          <button className="btn small" aria-label={`Answer for ${spell.name}`} onClick={() => setAnswering(spell.id)}>Answer</button>
        </div>
      ))}
      {asked ? <Review key={asked.id} spell={asked} onAdjust={() => setAdjusting(asked.id)} onClose={() => setAnswering(null)} /> : null}
      {adjusting ? <SpellEditor spellId={adjusting} onClose={() => setAdjusting(null)} /> : null}
    </>
  )
}

/** Practice towards a cantrip. With personal records on, those show it instead. */
export function Mastery() {
  const { state } = useGame()
  const practised = state.spells
    .filter((s) => !s.archived)
    .map((s) => ({ spell: s, days: masteryProgress(state, s.id).completed }))
    .filter((p) => p.days > 0)
    .sort((a, b) => b.days - a.days)

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Mastery</h2>
      </div>
      {practised.length === 0 ? <p className="empty-note">Each day you do a spell counts towards mastering it.</p> : null}
      <dl className="facts">
        {practised.map(({ spell, days }) => (
          <div key={spell.id}>
            <dt>{spell.name}</dt>
            <dd>
              {days} day{days === 1 ? '' : 's'}
              <span className="section-note block-note">{masteryNote(state, spell)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** How far a spell is from being a cantrip. Empty for one that can't become one. */
export function masteryNote(state: GameState, spell: Spell): string {
  if (spell.learned) return 'Already a cantrip'
  if (spell.goal || spell.ward) return ''
  if (isEligible(state, spell)) return 'Can be a cantrip'
  const { historyDays, completed } = masteryProgress(state, spell.id)
  const practice = MASTERY.completed - completed
  const wait = MASTERY.historyDays - historyDays
  if (practice <= 0) return `Can be a cantrip in ${count(wait, 'day')}`
  const more = `${practice} more day${practice === 1 ? '' : 's'} of practice`
  return wait > practice ? `Can be a cantrip from ${formatDate(addDays(state.today, wait))}, with ${more}` : `Can be a cantrip after ${more}`
}

function Review({ spell, onAdjust, onClose }: { spell: Spell; onAdjust: () => void; onClose: () => void }) {
  const { dispatch } = useGame()
  const [learning, setLearning] = useState(false)
  const answer = (value: 'keep' | 'adjust' | 'later') => {
    dispatch({ type: 'answerMastery', spellId: spell.id, answer: value })
    onClose()
  }

  return (
    <Sheet title={spell.name} subtitle="Does this still take effort to start?" onClose={onClose}>
      {learning ? (
        <Learn spell={spell} onCancel={() => setLearning(false)} onDone={onClose} />
      ) : (
        <div className="card-actions">
          <button className="btn small" onClick={() => answer('keep')}>Yes, keep it a spell</button>
          <button
            className="btn small"
            onClick={() => {
              answer('adjust')
              onAdjust()
            }}
          >
            Change the spell
          </button>
          <button className="btn small" onClick={() => setLearning(true)}>No, make it a cantrip</button>
          <button className="btn ghost small" onClick={() => answer('later')}>Ask me later</button>
        </div>
      )}
    </Sheet>
  )
}

function Learn({ spell, onCancel, onDone }: { spell: Spell; onCancel: () => void; onDone: () => void }) {
  const { state, dispatch } = useGame()
  const [minimum, setMinimum] = useState(spell.fallback)
  const [confirmed, setConfirmed] = useState(false)
  const [replace, setReplace] = useState('')
  const known = knownCantrips(state)
  const full = known.length >= cantripLimit(state, true)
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
        It’s small, and I can tell when it’s done
      </label>
      {full ? (
        <div className="field">
          <label htmlFor={`replace-${spell.id}`}>Your cantrips are full. Swap out</label>
          <Select id={`replace-${spell.id}`} value={replace} onChange={(e) => setReplace(e.target.value)}>
            <option value="">Choose one</option>
            {known.map((e) => (
              <option key={e.cantripId} value={e.cantripId}>{cantripInfo(state, e)?.name}</option>
            ))}
          </Select>
        </div>
      ) : null}
      <div className="card-actions">
        <button
          className="btn primary small"
          disabled={!ready}
          onClick={() => {
            dispatch({ type: 'learnCantrip', spellId: spell.id, minimum, replace: full ? replace : undefined })
            onDone()
          }}
        >
          Learn
        </button>
        {full ? (
          <button
            className="btn small"
            onClick={() => {
              dispatch({ type: 'saveMastery', spellId: spell.id })
              onDone()
            }}
          >
            Save for when there’s room
          </button>
        ) : null}
        <button className="btn ghost small" onClick={onCancel}>Back</button>
      </div>
    </>
  )
}
