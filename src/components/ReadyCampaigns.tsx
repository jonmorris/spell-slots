import { useState } from 'react'
import { hasSpell, inTheWay, isMonth, nextDate, nextDay, nextFirst, notNow, planFor, planOf, prepareDate, runDates, toResume, unitOf } from '../game/campaigns'
import type { CampaignPlan, ReadyCampaign } from '../game/campaign-kinds'
import { CAMPAIGN_GROUPS } from '../game/campaign-list'
import { addDays, formatDate, formatDay } from '../game/date'
import { isOpen } from '../game/state'
import type { CampaignRun, GameState } from '../game/types'
import { useGame } from '../store'
import { count } from '../ui/count'
import { ChevronRightIcon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import { CampaignMap } from './CampaignMap'
import { Orb } from './Orb'
import { PickList } from './PickList'

const isWardRun = (state: GameState, run: CampaignRun) => Boolean(state.spells.find((s) => s.id === run.spellId)?.ward)

const daysSoFar = (state: GameState, run: CampaignRun) =>
  `${count(runDates(state, run).length, 'day')} ${isWardRun(state, run) ? 'held' : 'done'}`

/** Where a campaign stands. It says what is next and what was done, never what wasn't. */
export function standing(state: GameState, run: CampaignRun): string {
  if (run.doneOn) return daysSoFar(state, run)
  if (!isMonth(run)) {
    const from = nextDate(state, run)
    return `Next up: ${unitOf(planFor(run)).toLowerCase()} ${nextDay(state, run)?.day ?? 1} of ${planOf(state, run).length}${from > addDays(state.today, 1) ? `, any time from ${formatDate(from)}` : ''}`
  }
  if (run.startsOn > state.today) return `Starts ${formatDate(run.startsOn)}`
  const until = `Until ${formatDate(run.endsOn!)}`
  return runDates(state, run).length > 0 ? `${daysSoFar(state, run)} · ${until}` : until
}

/** The ready-made campaigns, to look through and start. */
export function ChooseCampaign({ onClose }: { onClose: () => void }) {
  const { state } = useGame()
  const [picked, setPicked] = useState<ReadyCampaign | null>(null)
  if (picked) return <StartCampaign key={picked.id} campaign={picked} onBack={() => setPicked(null)} onClose={onClose} />
  const why = (c: ReadyCampaign) => notNow(state, c)?.replace(/^./, (x) => x.toUpperCase())
  return (
    <Sheet key="choose" title="Choose a campaign" subtitle="Pick one, and each day’s spells go into your slots for you. You can do one at a time, plus a month-long one from the end of this list. Rest whenever you need to." onClose={onClose}>
      {CAMPAIGN_GROUPS.map((group) => (
        <section className="campaign-group" key={group.name}>
          <h3 className="section-title">{group.name}</h3>
          {group.campaigns.filter((c) => !c.retired).map((c) => (
            <div className="book-row" key={c.id}>
              <button className="book-open with-chevron" disabled={Boolean(why(c))} onClick={() => setPicked(c)}>
                <span>
                  <span className="pick-name">{c.name}</span>
                  <span className="section-note">{why(c) ?? (c.kind === 'plan' && c.days.length > 7 ? `${count(c.days.length, unitOf(c).toLowerCase())}. ${c.about}` : c.about)}</span>
                </span>
                <ChevronRightIcon />
              </button>
            </div>
          ))}
        </section>
      ))}
    </Sheet>
  )
}

/** What a campaign holds, before starting it. */
export function StartCampaign({ campaign, onBack, onClose }: { campaign: ReadyCampaign; onBack: () => void; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const [spellId, setSpellId] = useState<string>()
  const [missing, setMissing] = useState('')
  const pick = campaign.kind === 'month' && !campaign.catalogId
  const first = nextFirst(state.today)
  const old = toResume(state, campaign)
  const now = inTheWay(state, campaign)
  const later = campaign.kind === 'month' ? inTheWay(state, campaign, first) : []
  const names = (runs: CampaignRun[]) => runs.map((r) => r.name).join(' and ')
  const start = (startsOn?: string, resume = false) => {
    if (pick && !spellId) return setMissing('Pick a spell or ward first.')
    dispatch({ type: 'startRun', campaignId: campaign.id, spellId, startsOn, resume, instead: true })
    onClose()
  }
  const spells = pick ? state.spells.filter((s) => isOpen(s) && !notNow(state, campaign, s.id)) : []
  return (
    <Sheet
      title={campaign.name}
      subtitle={campaign.about}
      textOnly={!pick}
      onClose={onClose}
      footer={(
        <>
          <p className="section-note" role="status">{missing}</p>
          {now.length + later.length > 0 ? (
            <p className="section-note block">
              {now.length > 0 ? `If you start today, ${names(now)} will end. ` : ''}
              {later.length > 0 ? `If you start on ${formatDate(first)}, ${names(later)} will end first. ` : ''}
              You keep what you’ve done{campaign.kind === 'plan' ? ', and you can pick it up again later' : ''}.
            </p>
          ) : null}
          {old ? <button className="btn primary wide gap-top" onClick={() => start(undefined, true)}>Carry on from {unitOf(planFor(old)).toLowerCase()} {nextDay(state, old)?.day}</button> : null}
          <button className={old ? 'btn wide gap-top' : 'btn primary wide gap-top'} onClick={() => start()}>{old ? 'Start over' : 'Start today'}</button>
          {campaign.kind === 'month' ? <button className="btn wide gap-top" onClick={() => start(first)}>Start on {formatDate(first)}</button> : null}
          <button className="btn ghost wide gap-top" onClick={onBack}>Back</button>
        </>
      )}
    >
      {campaign.kind === 'plan' && campaign.days.flat().some((s) => s.how) ? (
        <p className="day-sub">On Focus, tap ⋯ to see how to do a step. There’s a smaller version for hard days, and it counts the same.</p>
      ) : null}
      {campaign.kind === 'plan' && campaign.note ? <p className="day-sub">{campaign.note}</p> : null}
      {campaign.kind === 'plan' ? <Guide plan={campaign} /> : null}
      {campaign.kind === 'plan' ? (
        <PlanDays plan={campaign} />
      ) : (
        <p className="day-sub">It uses 1 slot a day for a month. Every day you {campaign.catalogId ? 'hold' : 'do'} it counts.</p>
      )}
      {pick ? (
        <PickList
          label="Find a spell"
          groups={[{ rows: spells.map((s) => ({ id: s.id, name: s.name, note: s.ward ? 'Ward' : undefined, on: s.id === spellId, onPick: () => { setSpellId(s.id); setMissing('') } })) }]}
        />
      ) : null}
    </Sheet>
  )
}

/** What a plan has to look up, folded away until it is wanted. */
export function Guide({ plan }: { plan: CampaignPlan | undefined }) {
  if (!plan?.guide) return null
  return (
    <div className="guide">
      {plan.guide.map(({ title, lines }) => (
        <details key={title}>
          <summary>{title}</summary>
          {lines.map((line) => (typeof line === 'string' ? <p key={line}>{line}</p> : <p key={line[0]}><b>{line[0]}</b><br />{line[1]}</p>))}
        </details>
      ))}
    </div>
  )
}

/** Every day of a plan, to read before starting it. */
function PlanDays({ plan }: { plan: CampaignPlan }) {
  return (
    <ol className="plan-days">
      {plan.days.map((steps, i) => {
        const part = plan.parts?.find((p) => p.from === i + 1)
        return (
          <li className="plan-day" key={i}>
            <span className="plan-mark" aria-hidden="true">{i + 1}</span>
            <div className="plan-body">
              {part ? <span className="plan-part">{part.name}{part.needs ? <span className="section-note block">{part.needs}</span> : null}</span> : null}
              <span className="section-note">{unitOf(plan)} {i + 1}</span>
              {steps.map((s) => <div className="plan-step" key={s.id}>{s.name}</div>)}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** A campaign under way, or a finished one to look back on. What it prepares is only completed on Focus. */
export function RunSheet({ run, onClose }: { run: CampaignRun; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const [confirming, setConfirming] = useState(false)
  const days = planOf(state, run)
  const left = days.flatMap((d) => d.steps).filter((s) => !s.done && !s.skipped).length
  const dates = runDates(state, run)
  const date = run.doneOn ? null : prepareDate(state, run)
  const plan = planFor(run)
  return (
    <Sheet
      title={run.name}
      subtitle={isMonth(run) || run.doneOn ? standing(state, run) : plan?.about}
      textOnly={run.doneOn !== null}
      onClose={onClose}
      footer={<button className="btn primary wide gap-top" onClick={onClose}>Done</button>}
    >
      {run.doneOn || hasSpell(state, run) ? null : <p className="section-note block">This campaign’s spell isn’t in your Spellbook anymore. Put it back to carry on, or end the campaign.</p>}
      {date ? (
        <button className="btn wide" onClick={() => dispatch({ type: 'prepareRun', runId: run.id, date })}>
          Prepare for {formatDay(date, state.today).toLowerCase()}
        </button>
      ) : null}
      {isMonth(run) ? (
        dates.length > 0 ? (
          <div className="month-marks" data-tier="2" role="img" aria-label={daysSoFar(state, run)}>
            {dates.map((d) => <Orb state="spent" ward={isWardRun(state, run)} key={d} />)}
          </div>
        ) : (
          <p className="empty-note">{isWardRun(state, run) ? 'Each day you hold adds a shield here.' : 'Each day you cast it adds a light here.'}</p>
        )
      ) : (
        <>
          {plan ? <CampaignMap plan={plan} days={days} next={nextDay(state, run)?.day} onSkip={left > 1 ? (stepId) => dispatch({ type: 'skipStep', runId: run.id, stepId }) : undefined} /> : null}
          <Guide plan={plan} />
        </>
      )}
      {run.doneOn ? null : <div className="danger-zone">
        {confirming ? (
          <>
            <button
              className="btn danger small"
              onClick={() => {
                dispatch({ type: 'endRun', runId: run.id })
                onClose()
              }}
            >
              End it, but keep what you did
            </button>
            <button className="btn ghost small" onClick={() => setConfirming(false)}>Keep going</button>
          </>
        ) : (
          <button className="btn ghost small" onClick={() => setConfirming(true)}>End campaign</button>
        )}
      </div>}
    </Sheet>
  )
}
