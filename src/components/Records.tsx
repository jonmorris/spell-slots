import { abilityOn } from '../game/abilities'
import { activityRecords } from '../game/practice'
import { useGame } from '../store'
import { Fold } from './Fold'
import { masteryNote } from './Mastery'
import { count } from '../ui/count'

export function Records() {
  const { state } = useGame()
  const records = activityRecords(state)
  const towards = (id: string) => {
    const spell = abilityOn(state, 'mastery') ? state.spells.find((s) => s.id === id && !s.archived) : undefined
    return spell ? masteryNote(state, spell) : ''
  }
  return (
    <Fold title="Personal records" note={records.length > 0 ? String(records.length) : ''}>
      {records.length === 0 ? <p className="empty-note">Your first record starts with the next spell you cast.</p> : null}
      {records.map((r) => {
        const mastery = towards(r.id)
        return (
          <details className="log" key={r.id}>
            <summary>{r.name}</summary>
            <dl className="facts">
              <div>
                <dt>Most weeks in a row</dt>
                <dd>{r.weeks}</dd>
              </div>
              {r.highest.length > 0 ? (
                <div>
                  <dt>Most in a day</dt>
                  <dd>{r.highest.join(' · ')}</dd>
                </div>
              ) : null}
              <div>
                <dt>Total practice</dt>
                <dd>{[count(r.times, 'day'), ...r.total].join(' · ')}</dd>
              </div>
              {mastery ? (
                <div>
                  <dt>Mastery</dt>
                  <dd>{mastery}</dd>
                </div>
              ) : null}
            </dl>
          </details>
        )
      })}
    </Fold>
  )
}
