import { weekdayName } from '../game/date'

const WEEK = [0, 1, 2, 3, 4, 5, 6]

/** The days of the week as buttons to turn on and off, 0 for Sunday. */
export function Weekdays({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  return (
    <div className="weekdays">
      {WEEK.map((d) => (
        <button
          key={d}
          aria-label={weekdayName(d, 'long')}
          aria-pressed={value.includes(d)}
          onClick={() => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d])}
        >
          {weekdayName(d, 'narrow')}
        </button>
      ))}
    </div>
  )
}
