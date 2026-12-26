import { useState } from 'react'
import { addDays, weekdayName, weekdaysInWords } from '../game/date'
import { noRoomTomorrow } from '../game/repeats'
import { getDay } from '../game/state'
import type { Spell } from '../game/types'
import { useGame } from '../store'

const WEEK = [0, 1, 2, 3, 4, 5, 6]

/** Sets a spell to be prepared by itself on some weekdays. Folded, so it stays out of the way. */
export function RepeatPicker({ spell }: { spell: Spell }) {
  const { state, dispatch } = useGame()
  const [open, setOpen] = useState(false)
  const set = (weekdays: number[]) => dispatch({ type: 'setRepeat', spellId: spell.id, weekdays })
  const { repeat } = spell
  const daily = repeat.length === WEEK.length
  return (
    <div className="repeat">
      <button className="btn ghost wide" aria-expanded={open} onClick={() => setOpen(!open)}>
        {repeat.length > 0 ? `Repeats: ${weekdaysInWords(repeat).replace('Every', 'every')}` : 'Repeat'}
      </button>
      {open ? (
        <div role="group" aria-label={`Repeat ${spell.name}`}>
          <div className="weekdays">
            {WEEK.map((d) => (
              <button
                key={d}
                aria-label={weekdayName(d, 'long')}
                aria-pressed={repeat.includes(d)}
                onClick={() => set(repeat.includes(d) ? repeat.filter((x) => x !== d) : [...repeat, d])}
              >
                {weekdayName(d, 'narrow')}
              </button>
            ))}
          </div>
          <button className="btn small" onClick={() => set(daily ? [] : WEEK)}>
            {daily ? 'Stop repeating' : 'Every day'}
          </button>
          <p className="section-note block" role="status">
            {repeat.length === 0
              ? 'Pick the days you want it prepared for you.'
              : getDay(state, addDays(state.today, 1)).rest
              ? 'Tomorrow is a rest day, so it starts after that.'
              : noRoomTomorrow(state, spell)
              ? 'Tomorrow’s slots are full, so it starts after that.'
              : 'From tomorrow, you’ll find it prepared on these days if a slot is free.'}
          </p>
        </div>
      ) : null}
    </div>
  )
}
