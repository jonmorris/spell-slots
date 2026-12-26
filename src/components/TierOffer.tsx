import { moveUpPlace } from '../game/state'
import { daysTowards, nameBelow, offeredTier } from '../game/tiers'
import { useGame } from '../store'

/** Asks if the player is ready for a harder version of a spell they have done enough. Both can be kept. */
export function TierOffer() {
  const { state, dispatch } = useGame()
  const entry = offeredTier(state)
  if (!entry) return null
  const place = moveUpPlace(state, entry.id)
  const below = nameBelow(state, entry)
  return (
    <div className="card" role="group" aria-label={`Ready for ${entry.name}?`}>
      <p className="section-note">{daysTowards(state, entry)} days of {below}</p>
      <h2 className="card-title">Ready for a stronger spell?</h2>
      <p className="tier-next">{entry.name}</p>
      <p className="section-note">
        {place === 'swap'
          ? `It takes the place of ${below} tomorrow. You keep both.`
          : place === 'free'
            ? 'It goes on tomorrow’s spells. You keep both.'
            : `Tomorrow is ${place === 'rest' ? 'a rest day' : 'full'}, so it waits in your Spellbook. You keep both.`}
      </p>
      <div className="card-actions">
        <button className="btn primary small" onClick={() => dispatch({ type: 'moveUp', catalogId: entry.id })}>
          {place === 'full' || place === 'rest' ? 'Yes, add it' : 'Yes, tomorrow'}
        </button>
        <button className="btn ghost small" onClick={() => dispatch({ type: 'declineTier', catalogId: entry.id })}>
          Not yet
        </button>
      </div>
    </div>
  )
}
