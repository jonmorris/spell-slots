import { useState } from 'react'
import { moveUpPlace } from '../game/state'
import { daysTowards, nameBelow } from '../game/tiers'
import type { HigherEntry } from '../game/catalog'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'

/** Asks if the player is ready for a harder version of a spell they have done enough. One line, so it covers little, and the rest opens. */
export function TierOffer({ entry }: { entry: HigherEntry }) {
  const { state, dispatch } = useGame()
  const [open, setOpen] = useState(false)
  const place = moveUpPlace(state, entry.id)
  const below = nameBelow(state, entry)
  const answer = (type: 'moveUp' | 'declineTier') => {
    setOpen(false)
    dispatch({ type, catalogId: entry.id })
  }
  return (
    <div className="card tier-ask" role="group" aria-label={`Ready for ${entry.name}?`}>
      <h2 className="card-title">Ready for a stronger spell?</h2>
      <button className="btn small" onClick={() => setOpen(true)}>See it</button>
      {open ? (
        <Sheet title={entry.name} subtitle={`${daysTowards(state, entry)} days of ${below}`} onClose={() => setOpen(false)}>
          <p>
            {place === 'swap'
              ? `It takes the place of ${below} tomorrow. You keep both.`
              : place === 'free'
                ? 'It goes on tomorrow’s spells. You keep both.'
                : `Tomorrow is ${place === 'rest' ? 'a rest day' : 'full'}, so it waits in your Spellbook. You keep both.`}
          </p>
          <div className="card-actions">
            <button className="btn primary small" onClick={() => answer('moveUp')}>
              {place === 'full' || place === 'rest' ? 'Yes, add it' : 'Yes, tomorrow'}
            </button>
            <button className="btn ghost small" onClick={() => answer('declineTier')}>
              Not yet
            </button>
          </div>
        </Sheet>
      ) : null}
    </div>
  )
}
