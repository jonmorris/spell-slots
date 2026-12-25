import { useState } from 'react'
import { goalProgress } from '../game/longterm'
import type { Item } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'

/** Records how far one session of a multi-day spell got. */
export function SessionSheet({ item, onClose }: { item: Item; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const spell = state.spells.find((s) => s.id === item.spellId)
  const goal = spell?.goal
  const [amount, setAmount] = useState(String(goal?.session ?? ''))
  const [usual, setUsual] = useState(false)
  if (!spell || !goal) return null

  const value = Number(amount)
  const valid = value > 0
  const before = goalProgress(state, spell)

  return (
    <Sheet
      title={spell.name}
      subtitle={`${before} of ${goal.total} ${goal.unit} so far.`}
      onClose={onClose}
      footer={
        <button
          className="btn primary wide gap-top"
          disabled={!valid}
          onClick={() => {
            dispatch({ type: 'toggleItem', itemId: item.id, amount: value })
            if (usual) dispatch({ type: 'updateSpell', id: spell.id, patch: { goal: { ...goal, session: value } } })
            onClose()
          }}
        >
          Cast
        </button>
      }
    >
      <div className="field">
        <label htmlFor="session-amount">How many {goal.unit}?</label>
        <input id="session-amount" type="number" min={0} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      {valid && value !== goal.session ? (
        <label className="confirm">
          <input type="checkbox" checked={usual} onChange={(e) => setUsual(e.target.checked)} />
          Plan {value} {goal.unit} from now on
        </label>
      ) : null}
    </Sheet>
  )
}
