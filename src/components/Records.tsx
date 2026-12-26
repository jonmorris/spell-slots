import { abilityOn } from '../game/abilities'
import { activityRecords } from '../game/practice'
import { useGame } from '../store'
import { masteryNote } from './Mastery'

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export function Records() {
  const { state } = useGame()
  const records = activityRecords(state)
  const towards = (id: string) => {
    const spell = abilityOn(state, 'mastery') ? state.spells.find((s) => s.id === id && !s.archived) : undefined
    return spell ? masteryNote(state, spell) : ''
  }
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Personal records</h2>
      </div>
      {records.length === 0 ? <p className="empty-note">Your first record starts with the next spell you cast.</p> : null}
      {records.map((r) => {
        const mastery = towards(r.id)
        return (
          <details className="log" key={r.id}>
            <summary>{r.name}</summary>
            <dl className="facts">
              <div>
                <dt>Longest run</dt>
                <dd>{count(r.weeks, 'week')}</dd>
              </div>
              {r.highest.length > 0 ? (
                <div>
                  <dt>Highest target</dt>
                  <dd>{r.highest.join(' · ')}</dd>
                </div>
              ) : null}
              <div>
                <dt>Total practice</dt>
                <dd>{[count(r.times, 'time'), ...r.total].join(' · ')}</dd>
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
    </section>
  )
}
