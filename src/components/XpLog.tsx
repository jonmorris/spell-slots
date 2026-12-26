import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { BONUS, FINISH_DAYS, PAID_CASTS, PAID_TASKS, TIER_XP, XP } from '../game/config'
import { formatDay } from '../game/date'
import { xpLog } from '../game/state'
import { tierOf } from '../game/tiers'
import type { AbilityId, GameState } from '../game/types'
import { PREVIEW } from '../preview'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'

/** Days listed at a time. A year of them at once would be slow to open. */
const PAGE = 30

const FINISHABLE: [AbilityId, string][] = [['goals', 'multi-day spell'], ['campaigns', 'campaign']]

/** Whether the player has any spell above tier 1 to cast, or has made tiers of their own. */
const hasTiers = (state: GameState) =>
  state.earned.length > 0 || state.bought.length > 0 || state.spells.some((s) => (s.tiers?.length ?? 0) > 1 || (s.catalogId && tierOf(s.catalogId) > 1))

/** What gives XP and how much, leaving out what the player hasn't got yet. */
function rules(state: GameState): [string, number][] {
  const finish = FINISHABLE.filter(([id]) => abilityOn(state, id)).map(([, name]) => name)
  return [
    ['Spell or ward', XP.spell],
    ...(hasTiers(state) ? TIER_XP.slice(1).map((xp, i): [string, number] => [`At tier ${i + 2}${i + 2 === TIER_XP.length ? ' or higher' : ''}`, xp]) : []),
    [`Each cantrip, the first ${PAID_CASTS} times a day`, XP.cantrip],
    [`Side quest or quest task, up to ${PAID_TASKS} a day`, XP.extra],
    ['Planning tomorrow, even as a rest day', XP.ahead],
    ['Doing everything you prepared for a day', BONUS.day],
    ['Every 3rd day you do that, in a row or not', BONUS.third],
    ...(finish.length > 0 ? [[`Finishing a ${finish.join(' or ')} after ${FINISH_DAYS} or more days of casting`, XP.finish] as [string, number]] : []),
    ...(state.runs.length > 0 ? [[`Finishing a ready-made campaign after ${FINISH_DAYS} or more days of work`, XP.finish] as [string, number]] : []),
    ...(state.quests.length > 0 ? [[`Finishing a quest after ${FINISH_DAYS} or more days of work`, XP.finish] as [string, number]] : []),
    ...(abilityOn(state, 'challenges') || abilityOn(state, 'interest') ? [['Finishing a challenge', XP.finish] as [string, number]] : []),
  ]
}

/** The list of what gives XP. Setup shows it too. */
export function XpRules() {
  const { state } = useGame()
  return (
    <dl className="facts">
      {rules(state).map(([name, xp]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>+{xp}</dd>
        </div>
      ))}
    </dl>
  )
}

/** What gives XP, then what gave it, by day. A day that gave none isn't listed. */
export function XpLog({ onClose }: { onClose: () => void }) {
  const { state } = useGame()
  const [shown, setShown] = useState(PAGE)
  const { days, other } = xpLog(state)
  return (
    <Sheet title="XP log" subtitle={`${state.xp.toLocaleString()} XP in total`} onClose={onClose} textOnly>
      <section className="xp-day">
        <h3>How you earn XP</h3>
        <XpRules />
      </section>
      {state.xp === 0 ? <p className="empty-note gap-top">Cast a spell and it shows up here.</p> : null}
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
            {PREVIEW ? 'XP from before this log started, or from the debug buttons.' : 'XP from before this log started.'}
          </p>
        </section>
      ) : null}
    </Sheet>
  )
}
