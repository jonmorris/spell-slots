import { wardsToMark } from '../game/state'
import { useGame } from '../store'
import { CloseIcon } from '../ui/icons'
import { Room } from '../ui/Still'
import { CastButton } from './CastButton'

/** Yesterday's wards, so one can be marked the morning after. It goes by itself when the day does. */
export function WardsToMark({ onShort }: { onShort: () => void }) {
  const { state, dispatch } = useGame()
  const wards = wardsToMark(state)
  if (wards.length === 0) return null
  const ask = `From yesterday · ${state.settings.holdToCast ? 'Press and hold' : 'Tap'} if it held`
  return (
    <section className="section from-yesterday" aria-label="From yesterday">
      {wards.map((item) => (
        <div className={item.done ? 'slot filled spent' : 'slot filled'} data-tier="2" key={item.id}>
          <CastButton
            item={item}
            onPress={() => dispatch({ type: 'holdLate', itemId: item.id })}
            onShort={onShort}
            meta={<Room of={[ask]}>{item.done ? 'Held yesterday' : ask}</Room>}
          />
          <button className="slot-drop" aria-label={`Dismiss ${item.name}`} onClick={() => dispatch({ type: 'closeWard', itemId: item.id })}>
            <CloseIcon />
          </button>
        </div>
      ))}
    </section>
  )
}
