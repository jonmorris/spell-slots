import { freeSlots, getDay } from '../game/state'
import { useGame } from '../store'

/** Makes a day a rest day or undoes it. The screen changes under the button, so it starts again from the heading. */
function useRest(date: string) {
  const { dispatch } = useGame()
  return (on: boolean) => {
    dispatch({ type: 'setRest', date, on })
    requestAnimationFrame(() => {
      window.scrollTo(0, 0)
      document.querySelector<HTMLElement>('.day-line')?.focus({ preventScroll: true })
    })
  }
}

/** Offers a day with nothing in it. It sits under everything else, so it is there without asking. */
export function RestButton({ date }: { date: string }) {
  const { state } = useGame()
  const setResting = useRest(date)
  return (
    <button className="btn ghost wide rest-button" onClick={() => setResting(true)}>
      {date === state.today ? 'Make today a rest day' : 'Make tomorrow a rest day'}
    </button>
  )
}

/** A rest day. It never lists what was prepared before, only says that it can come back. */
export function RestDay({ date, onPrepare }: { date: string; onPrepare: () => void }) {
  const { state } = useGame()
  const setResting = useRest(date)
  const when = date === state.today ? 'today' : 'tomorrow'
  return (
    <div className="rest-day">
      <svg className="moon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.6 8.6 0 1 0 11.1 11.1Z" />
      </svg>
      <p>There’s nothing you need to do {when}.</p>
      <p className="day-sub">
        {getDay(state, date).rest?.aside.length
          ? 'If you change your mind, undo it and your spells come back.'
          : 'If you change your mind, you can undo it.'}
      </p>
      <div className="rest-choices">
        <button className="btn small" onClick={() => setResting(false)}>Undo rest day</button>
        {freeSlots(state, date) > 0 ? <button className="btn ghost small" onClick={onPrepare}>Prepare a spell anyway</button> : null}
      </div>
    </div>
  )
}
