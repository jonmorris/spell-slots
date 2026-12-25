import { formatDay } from '../game/date'
import { activityRecords } from '../game/practice'
import { totals } from '../game/state'
import type { Accomplishment } from '../game/types'
import { useGame } from '../store'

const KINDS: Record<Accomplishment['kind'], string> = {
  goal: 'Finished',
  challenge: 'Challenge',
  campaign: 'Campaign',
  book: 'Spellbook',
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

/** Everything so far, worked out from the history, so it goes on growing at the last level. */
export function Retrospective() {
  const { state } = useGame()
  const all = totals(state)
  const records = activityRecords(state)
  const reached = state.levelLog.find((l) => l.level === 20)?.date
  const milestones = state.campaigns.flatMap((c) => c.milestones).filter((m) => m.doneOn).length
  const facts: [string, string | number][] = [
    ['Began', formatDay(state.enrolledOn, state.today)],
    ...(reached ? ([['Reached Archmage', formatDay(reached, state.today)]] as [string, string][]) : []),
    ['Days with a spell cast', Object.values(state.days).filter((d) => d.items.some((i) => i.done)).length],
    ['Spells cast', all.spells],
    ['Cantrips done', all.cantrips],
    ['Other things done', all.extras],
    ['Different activities', records.length],
    ['Longest run of weeks', Math.max(0, ...records.map((r) => r.weeks))],
    ['Accomplishments', state.accomplishments.length],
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
      {records.length > 0 ? <h3 className="section-note block">Most practised</h3> : null}
      <dl className="facts">
        {records.slice(0, 5).map((r) => (
          <div key={r.id}>
            <dt>{r.name}</dt>
            <dd>{[`${r.times} time${r.times === 1 ? '' : 's'}`, ...r.total].join(' · ')}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
