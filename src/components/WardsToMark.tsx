import { wardsToMark } from '../game/state'
import { useGame } from '../store'
import { CloseIcon } from '../ui/icons'
import { Orb } from './Orb'

/** Yesterday's wards, so one can be marked the morning after. It goes by itself when the day does. */
export function WardsToMark() {
  const { state, dispatch } = useGame()
  const wards = wardsToMark(state)
  if (wards.length === 0) return null
  return (
    <section className="section from-yesterday" aria-label="From yesterday">
      {wards.map((item) => (
        <div className={item.done ? 'slot filled spent' : 'slot filled'} data-branch="ward" key={item.id}>
          <button className="slot-main" aria-pressed={item.done} onClick={() => dispatch({ type: 'holdLate', itemId: item.id })}>
            <Orb state={item.done ? 'spent' : 'ready'} ward />
            <span className="slot-body">
              <span className="slot-name">{item.name}</span>
              <span className="slot-meta">{item.done ? 'Held yesterday' : 'From yesterday · Tap if it held'}</span>
            </span>
          </button>
          <button className="slot-drop" aria-label={`Put away ${item.name}`} onClick={() => dispatch({ type: 'closeWard', itemId: item.id })}>
            <CloseIcon />
          </button>
        </div>
      ))}
    </section>
  )
}
