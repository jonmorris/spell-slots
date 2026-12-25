import type { Item } from '../game/types'
import { useGame } from '../store'

/** A ritual's preparation list. Nothing here has to be ticked before casting. */
export function Checklist({ item, date }: { item: Item; date: string }) {
  const { dispatch } = useGame()
  if (!item.checklist) return null
  return (
    <div className="checklist" role="group" aria-label={`Things to get ready for ${item.name}`}>
      {item.checklist.map((tick, index) => (
        <label key={tick.text}>
          <input
            type="checkbox"
            checked={tick.done}
            onChange={() => dispatch({ type: 'tickItem', date, itemId: item.id, index })}
          />
          {tick.text}
        </label>
      ))}
    </div>
  )
}
