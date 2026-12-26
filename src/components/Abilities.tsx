import { eligibleAbilities, offeredAbility } from '../game/abilities'
import { useGame } from '../store'
import { Switch } from '../ui/Switch'

/** The one ability waiting for an answer, if there is one. */
export function AbilityOffer() {
  const { state, dispatch } = useGame()
  const offer = offeredAbility(state)
  if (!offer) return null
  return (
    <section className="card" aria-label={`New ability: ${offer.name}`}>
      <div className="levelup-kicker">New ability · level {offer.level}</div>
      <h2 className="card-title">{offer.name}</h2>
      <p className="day-sub">{offer.intro} {offer.about}</p>
      <div className="card-actions">
        <button className="btn primary small" onClick={() => dispatch({ type: 'setAbility', id: offer.id, on: true })}>
          Turn on
        </button>
        <button className="btn ghost small" onClick={() => dispatch({ type: 'setAbility', id: offer.id, on: false })}>
          Maybe later
        </button>
      </div>
    </section>
  )
}

export function AbilitySettings() {
  const { state, dispatch } = useGame()
  const answered = eligibleAbilities(state).filter((a) => state.abilities[a.id] !== undefined)
  if (answered.length === 0) return null
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Abilities</h2>
      </div>
      <p className="section-note block">Turning one off hides it and keeps everything it recorded.</p>
      {answered.map((a) => (
        <Switch
          key={a.id}
          label={a.name}
          note={a.about}
          on={state.abilities[a.id] === 'on'}
          onChange={(on) => dispatch({ type: 'setAbility', id: a.id, on })}
        />
      ))}
    </section>
  )
}
