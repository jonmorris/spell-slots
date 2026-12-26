import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { addDays, formatLong, keyToDate } from '../game/date'
import { progressGrid } from '../game/grid'
import { useGame } from '../store'

/** Weeks shown at first, and how many more each time. */
const WEEKS = 12

const short = (date: string) => keyToDate(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
const letter = (date: string) => keyToDate(date).toLocaleDateString(undefined, { weekday: 'narrow' })

/**
 * A row for each thing done and a square for each day it was done on. The names stay
 * put while the days scroll. A day with nothing is plain background and isn't counted.
 */
export function ProgressGrid() {
  const { state } = useGame()
  const [most, setMost] = useState(WEEKS)
  const { weeks, groups, earlier } = useMemo(() => progressGrid(state, most), [state, most])
  const scroller = useRef<HTMLDivElement>(null)
  const now = useRef<HTMLTableCellElement>(null)
  const width = useRef(0)

  // Opens with today at the right edge. Earlier weeks go in on the left without moving what is in view.
  useLayoutEffect(() => {
    const box = scroller.current
    if (!box || !now.current) return
    if (width.current === 0) box.scrollLeft = now.current.offsetLeft + now.current.offsetWidth - box.clientWidth
    else box.scrollLeft += box.scrollWidth - width.current
    width.current = box.scrollWidth
  }, [weeks.length])

  if (groups.length === 0) return <p className="empty-note">Every spell you cast gets written here.</p>

  const days = weeks.flatMap((week) => Array.from({ length: 7 }, (_, i) => addDays(week, i)))
  return (
    <>
      <div className="grid-scroll" ref={scroller} tabIndex={0} role="region" aria-label="What you did each day">
        <table className="grid">
          <thead>
            <tr>
              <td className="grid-name" />
              {weeks.map((week) => <th key={week} colSpan={7} scope="colgroup" className="week"><span><span className="sr-only">Week of </span>{short(week)}</span></th>)}
            </tr>
            <tr>
              <td className="grid-name" />
              {days.map((date, i) => (
                <th key={date} scope="col" ref={date === state.today ? now : undefined} className={`${i % 7 === 0 ? 'week' : ''}${date === state.today ? ' now' : ''}`}>
                  <span aria-hidden="true">{letter(date)}<b>{keyToDate(date).getDate()}</b></span>
                  <span className="sr-only">{formatLong(date)}</span>
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group.id}>
              <tr className="grid-group">
                <th className="grid-name" scope="rowgroup">{group.name}</th>
                {weeks.map((week) => <td key={week} colSpan={7} className="week" />)}
              </tr>
              {group.rows.map((row) => (
                <tr key={row.name}>
                  <th className="grid-name" scope="row"><span>{row.name}</span></th>
                  {days.map((date, i) => (
                    <td key={date} className={`${i % 7 === 0 ? 'week' : ''}${row.dates.has(date) ? ' on' : date <= state.today && state.days[date]?.rest ? ' rest' : ''}`}>
                      {row.dates.has(date) ? <span className="sr-only">{group.id === 'ward' ? 'Held' : group.id === 'rest' ? 'Rested' : 'Done'}</span> : null}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      {earlier ? (
        <button className="btn ghost small gap-top" onClick={() => setMost(most + WEEKS)}>Show earlier weeks</button>
      ) : null}
    </>
  )
}
