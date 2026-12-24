import { TOMES } from '../game/tomes'
import { TIER_INFO } from '../game/rules'
import { hasSpell } from '../game/state'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'

export function TomeSheet({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame()

  return (
    <Sheet
      title="Tomes"
      subtitle="Ready-made sets. Adding one fills your spellbook, not your day."
      onClose={onClose}
    >
      {TOMES.map((tome) => {
        const owned = tome.spells.every((s) => hasSpell(state, s))
        return (
          <details className="tome" key={tome.id}>
            <summary className="choice">
              <span className="choice-icon" aria-hidden="true">
                {tome.icon}
              </span>
              <span className="choice-body">
                <b>{tome.title}</b>
                <span>{tome.pitch}</span>
              </span>
            </summary>
            <ul className="creation-spells tome-spells">
              {tome.spells.map((s) => (
                <li key={s.name}>
                  <b>{s.name}</b>
                  <span>
                    {TIER_INFO[s.tier].short} · {s.notes}
                  </span>
                </li>
              ))}
            </ul>
            <button
              className="btn primary wide"
              disabled={owned}
              onClick={() => dispatch({ type: 'addTome', tomeId: tome.id })}
            >
              {owned ? 'In your spellbook' : `Add ${tome.title}`}
            </button>
          </details>
        )
      })}
    </Sheet>
  )
}
