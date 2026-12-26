import { useState } from 'react'
import { formatDay } from '../game/date'
import { isMastered } from '../game/mastery'
import { practiceDates } from '../game/practice'
import { useGame } from '../store'
import { EMBLEMS, Emblem } from './Emblem'
import { SpellPicker } from './SpellPicker'

export function SignatureSpell() {
  const { state, dispatch } = useGame()
  const [choosing, setChoosing] = useState(false)
  const chosen = state.signature
  const spell = state.spells.find((s) => s.id === chosen?.spellId)
  const mastered = state.spells.filter((s) => !s.archived && (s.id === spell?.id || isMastered(state, s.id)))
  const dates = spell ? practiceDates(state, spell.id) : []

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Signature spell</h2>
      </div>
      {spell && chosen ? (
        <div className="card signature-card">
          <Emblem art={chosen.art} large />
          <h3 className="card-title">{spell.name}</h3>
          {dates.length > 0 ? (
            <p className="day-sub">
              Done on {dates.length} day{dates.length === 1 ? '' : 's'} since {formatDay(dates[0], state.today)}
            </p>
          ) : null}
          <div className="card-actions" role="group" aria-label="Emblem">
            {EMBLEMS.map((name, art) => (
              <button
                className="emblem-choice"
                key={name}
                aria-label={name}
                aria-pressed={art === chosen.art}
                onClick={() => dispatch({ type: 'setSignature', signature: { ...chosen, art } })}
              >
                <Emblem art={art} />
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {mastered.length === 0 ? (
        <p className="empty-note">Once you’ve mastered a spell, you can show it off here.</p>
      ) : (
        <button className="btn small gap-top" onClick={() => setChoosing(true)}>
          {spell ? 'Change signature spell' : 'Choose a signature spell'}
        </button>
      )}
      {choosing ? (
        <SpellPicker
          title="Signature spell"
          subtitle="Choose one you’ve mastered."
          spells={mastered}
          picked={spell ? [spell.id] : []}
          onPick={(id) =>
            dispatch({ type: 'setSignature', signature: id === spell?.id ? null : { spellId: id, art: chosen?.art ?? 0 } })
          }
          onClose={() => setChoosing(false)}
        />
      ) : null}
    </section>
  )
}
