import { useState } from 'react'
import { hasSpell, inTheWay, isMonth, nextDate, nextDay, nextFirst, notNow, planFor, planOf, prepareDate, readyCampaign, runDates, toResume, unitOf } from '../game/campaigns'
import type { CampaignPlan, ReadyCampaign } from '../game/campaign-kinds'
import { CAMPAIGN_GROUPS } from '../game/campaign-list'
import { addDays, formatDate, formatDay } from '../game/date'
import { isOpen } from '../game/state'
import type { CampaignRun, GameState } from '../game/types'
import { useGame } from '../store'
import { count } from '../ui/count'
import { CheckIcon, ChevronRightIcon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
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
    return `${unitOf(planFor(run))} ${nextDay(state, run)?.day ?? 1} of ${planOf(state, run).length} is next${from > addDays(state.today, 1) ? `, from ${formatDate(from)}` : ''}`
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
    <Sheet key="choose" title="Choose a campaign" subtitle="Each one puts its spells in your slots for you. Do one at a time, plus a month of one thing if you like. A day off costs nothing." onClose={onClose}>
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
              {now.length > 0 ? `Starting today ends ${names(now)}. ` : ''}
              {later.length > 0 ? `Starting on ${formatDate(first)} ends ${names(later)} by then. ` : ''}
              What you did counts{campaign.kind === 'plan' ? ', and you can pick it up again later' : ''}.
            </p>
          ) : null}
          {old ? <button className="btn primary wide gap-top" onClick={() => start(undefined, true)}>Go on from {unitOf(planFor(old)).toLowerCase()} {nextDay(state, old)?.day}</button> : null}
          <button className={old ? 'btn wide gap-top' : 'btn primary wide gap-top'} onClick={() => start()}>{old ? 'Start over' : 'Start today'}</button>
          {campaign.kind === 'month' ? <button className="btn wide gap-top" onClick={() => start(first)}>Start on {formatDate(first)}</button> : null}
          <button className="btn ghost wide gap-top" onClick={onBack}>Back</button>
        </>
      )}
    >
      {campaign.kind === 'plan' && campaign.days.flat().some((s) => s.how) ? (
        <p className="day-sub">The ⋯ on Focus shows how to do each one, and a smaller version that counts the same.</p>
      ) : null}
      {campaign.kind === 'plan' && campaign.note ? <p className="day-sub">{campaign.note}</p> : null}
      {campaign.kind === 'plan' ? <Guide plan={campaign} /> : null}
      {campaign.kind === 'plan' ? (
        <PlanDays plan={campaign} days={campaign.days.map((steps, i) => ({ day: i + 1, steps: steps.map((s) => ({ ...s, done: false, skipped: false })) }))} />
      ) : (
        <p className="day-sub">It uses 1 slot a day for a month. Only the days you {campaign.catalogId ? 'hold' : 'do'} it are counted.</p>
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

interface PlanDaysProps {
  plan: CampaignPlan | undefined
  days: ReturnType<typeof planOf>
  /** The day that is next, once it is under way. */
  next?: number
  onSkip?: (stepId: string) => void
}

/** Every day of a plan. It is only to look at: the steps are done on Focus. */
function PlanDays({ plan, days, next, onSkip }: PlanDaysProps) {
  return (
    <ol className="plan-days">
      {days.map(({ day, steps }) => {
        const done = steps.some((s) => s.done) && steps.every((s) => s.done || s.skipped)
        const part = plan?.parts?.find((p) => p.from === day)
        return (
          <li className={day === next ? 'plan-day is-next' : 'plan-day'} aria-current={day === next ? 'step' : undefined} key={day}>
            <span className={done ? 'plan-mark is-done' : 'plan-mark'} aria-hidden="true">{done ? <CheckIcon /> : day}</span>
            <div className="plan-body">
              {part ? <span className="plan-part">{part.name}{part.needs ? <span className="section-note block">{part.needs}</span> : null}</span> : null}
              <span className="section-note">{unitOf(plan)} {day}{day === next ? ', next' : ''}{done ? <span className="sr-only">, done</span> : null}</span>
              {steps.map((s) => (
                <div className="plan-step" key={s.id}>
                  <span>
                    {s.name}{s.skipped ? ' · Left out' : s.done && !done ? ' · Done' : ''}
                    {day === next && s.how && !s.done && !s.skipped ? <span className="plan-how">{s.how}</span> : null}
                  </span>
                  {onSkip && day === next && !s.done && !s.skipped ? (
                    <button className="btn ghost small" aria-label={`Leave out ${s.name}`} onClick={() => onSkip(s.id)}>Leave out</button>
                  ) : null}
                </div>
              ))}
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
  const about = readyCampaign(run.campaignId)?.about
  return (
    <Sheet
      title={run.name}
      subtitle={isMonth(run) || run.doneOn ? standing(state, run) : about}
      textOnly={run.doneOn !== null}
      onClose={onClose}
      footer={<button className="btn primary wide gap-top" onClick={onClose}>Done</button>}
    >
      {run.doneOn || hasSpell(state, run) ? null : <p className="section-note block">Its spell isn’t in your Spellbook now, so there’s nothing to prepare. Put it back, or end this campaign.</p>}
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
        <><Guide plan={planFor(run)} /><PlanDays plan={planFor(run)} days={days} next={nextDay(state, run)?.day} onSkip={left > 1 ? (stepId) => dispatch({ type: 'skipStep', runId: run.id, stepId }) : undefined} /></>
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
              End it, keeping what you did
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
