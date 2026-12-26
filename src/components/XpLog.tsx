import { useState } from 'react'
import { formatDay } from '../game/date'
import { xpLog } from '../game/state'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'

/** Days listed at a time. A year of them at once would be slow to open. */
const PAGE = 30

/** What gave XP, by day. A day that gave none isn't listed. */
export function XpLog({ onClose }: { onClose: () => void }) {
  const { state } = useGame()
  const [shown, setShown] = useState(PAGE)
  const { days, other } = xpLog(state)
  return (
    <Sheet title="XP log" subtitle={`${state.xp.toLocaleString()} XP in total`} onClose={onClose}>
      {state.xp === 0 ? <p className="empty-note">Cast a spell and it shows up here.</p> : null}
      {days.slice(0, shown).map((day) => (
        <section className="xp-day" key={day.date}>
          <h3>
            <span>{formatDay(day.date, state.today)}</span>
            <span>+{day.xp} XP</span>
          </h3>
          <dl className="facts">
            {day.entries.map((e) => (
              <div key={e.id}>
                <dt>{e.name}</dt>
                <dd>+{e.xp}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      {days.length > shown ? (
        <button className="btn wide gap-top" onClick={() => setShown(shown + PAGE)}>Show earlier days</button>
      ) : other > 0 ? (
        <section className="xp-day">
          <h3>
            <span>Other XP</span>
            <span>+{other.toLocaleString()} XP</span>
          </h3>
          <p className="section-note block">
            From before the current XP rules, or from the debug buttons. It can’t be split up by day.
          </p>
        </section>
      ) : null}
    </Sheet>
  )
}
