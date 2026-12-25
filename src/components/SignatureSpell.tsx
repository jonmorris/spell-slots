import { formatDay } from '../game/date'
import { isMastered } from '../game/mastery'
import { practiceDates } from '../game/practice'
import { useGame } from '../store'
import { EMBLEMS, Emblem } from './Emblem'

export function SignatureSpell() {
  const { state, dispatch } = useGame()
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
              {dates.length} time{dates.length === 1 ? '' : 's'} since {formatDay(dates[0], state.today)}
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
        <p className="empty-note">Once you have mastered a spell, you can feature it here.</p>
      ) : (
        <div className="field">
          <label htmlFor="signature">Featured spell</label>
          <select
            id="signature"
            value={spell?.id ?? ''}
            onChange={(e) =>
              dispatch({ type: 'setSignature', signature: e.target.value ? { spellId: e.target.value, art: chosen?.art ?? 0 } : null })
            }
          >
            <option value="">None</option>
            {mastered.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      )}
    </section>
  )
}
