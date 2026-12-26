import { getDay } from '../game/state'
import { useGame } from '../store'

interface SwapChoiceProps {
  date: string
  /** What to call the date, such as "tomorrow" or "Fri, Jan 2". */
  label: string
  /** Gets the prepared item that gives up its slot. */
  onPick: (itemId: string) => void
}

/** Asks which prepared spell a full day should give up. Cast ones aren't offered. */
export function SwapChoice({ date, label, onPick }: SwapChoiceProps) {
  const { state } = useGame()
  return (
    <div role="group" aria-label={`Swap in for ${label}`}>
      <p className="section-note block">{label.replace(/^./, (c) => c.toUpperCase())} is full. Which one should it replace?</p>
      {getDay(state, date).items.filter((i) => !i.done).map((i) => (
        <button className="pick-row" key={i.id} onClick={() => onPick(i.id)}>
          <span className="book-body">{i.name}</span>
        </button>
      ))}
    </div>
  )
}
