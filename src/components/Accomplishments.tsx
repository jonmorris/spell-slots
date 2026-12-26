import { formatDay } from '../game/date'
import { activityRecords } from '../game/practice'
import type { Accomplishment } from '../game/types'
import { useGame } from '../store'

const KINDS: Record<Accomplishment['kind'], string> = {
  goal: 'Finished',
  challenge: 'Challenge',
  campaign: 'Campaign',
  book: 'Book',
  quest: 'Quest',
  run: 'Campaign',
}

export function Accomplishments() {
  const { state } = useGame()
  if (state.accomplishments.length === 0) return null
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Accomplishments</h2>
      </div>
      <dl className="facts">
        {[...state.accomplishments].reverse().map((a) => (
          <div key={a.id}>
            <dt>{a.name}</dt>
            <dd>{KINDS[a.kind]} · {formatDay(a.date, state.today)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** What the rest of Progress doesn't already show, worked out from the history, so it goes on growing at the last level. */
export function Retrospective() {
  const { state } = useGame()
  const records = activityRecords(state)
  const milestones = state.campaigns.flatMap((c) => c.milestones).filter((m) => m.doneOn).length
  const facts: [string, string | number][] = [
    ['First day', formatDay(state.enrolledOn, state.today)],
    ['Days you cast a spell', Object.values(state.days).filter((d) => d.items.some((i) => i.done)).length],
    ['Different spells and cantrips', records.length],
    ['Most weeks in a row at one thing', Math.max(0, ...records.map((r) => r.weeks))],
    ['Campaign milestones', milestones],
  ]
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Archmage record</h2>
      </div>
      <dl className="facts">
        {facts.filter(([, value]) => value !== 0).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value.toLocaleString()}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
