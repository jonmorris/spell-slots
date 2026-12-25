import { daysTowards, nameBelow, offeredTier, tierOf } from '../game/tiers'
import { useGame } from '../store'

/** Says that a harder version of a spell has been earned. Both can be kept. */
export function TierOffer() {
  const { state, dispatch } = useGame()
  const entry = offeredTier(state)
  if (!entry) return null
  return (
    <div className="card" role="group" aria-label={`You earned ${entry.name}`}>
      <p className="section-note">You earned a tier {tierOf(entry.id)} spell</p>
      <h2 className="card-title">{entry.name}</h2>
      <p className="day-sub">
        {nameBelow(state, entry)}: done on {daysTowards(state, entry)} days. You keep both.
      </p>
      <div className="card-actions">
        <button className="btn primary small" onClick={() => dispatch({ type: 'addFromBook', catalogId: entry.id })}>
          Add to Spellbook
        </button>
        <button className="btn ghost small" onClick={() => dispatch({ type: 'declineTier', catalogId: entry.id })}>
          Leave in the Library
        </button>
      </div>
    </div>
  )
}
