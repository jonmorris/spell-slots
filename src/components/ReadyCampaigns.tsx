import { useState } from 'react'
import { hasSpell, isMonth, nextDay, nextFirst, notNow, openRuns, planOf, prepareDate, readyCampaign, READY_CAMPAIGNS, runDates, type ReadyCampaign } from '../game/campaigns'
import { formatDate, formatDay } from '../game/date'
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
function standing(state: GameState, run: CampaignRun): string {
  if (!isMonth(run)) return `Day ${nextDay(state, run)?.day ?? 1} of ${planOf(state, run).length} is next`
  if (run.startsOn > state.today) return `Starts ${formatDate(run.startsOn)}`
  const until = `Until ${formatDate(run.endsOn!)}`
  return runDates(state, run).length > 0 ? `${daysSoFar(state, run)} · ${until}` : until
}

/** The ready-made campaigns under way, and a way to choose one. What they prepare is only completed on Focus. */
export function ReadyCampaigns() {
  const { state } = useGame()
  const [choosing, setChoosing] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const runs = openRuns(state)
  const opened = runs.find((r) => r.id === openId)
  return (
    <section className="section" aria-label="Campaigns">
      <div className="section-head">
        <h2 className="section-title">Campaigns</h2>
        <span className="section-note">Ready-made, a day at a time</span>
      </div>
      {runs.map((run) => (
        <div className="book-row" key={run.id}>
          <button className="book-open with-chevron" aria-haspopup="dialog" onClick={() => setOpenId(run.id)}>
            <span>
              <span className="pick-name">{run.name}</span>
              <span className="section-note">{standing(state, run)}</span>
            </span>
            <ChevronRightIcon />
          </button>
        </div>
      ))}
      <button className="btn wide gap-top" onClick={() => setChoosing(true)}>
        Choose a campaign
      </button>
      {choosing ? <ChooseCampaign onClose={() => setChoosing(false)} /> : null}
      {opened ? <RunSheet run={opened} onClose={() => setOpenId(null)} /> : null}
    </section>
  )
}

function ChooseCampaign({ onClose }: { onClose: () => void }) {
  const { state } = useGame()
  const [picked, setPicked] = useState<ReadyCampaign | null>(null)
  if (picked) return <StartCampaign key={picked.id} campaign={picked} onBack={() => setPicked(null)} onClose={onClose} />
  const why = (c: ReadyCampaign) => notNow(state, c)?.replace(/^./, (x) => x.toUpperCase())
  return (
    <Sheet key="choose" title="Choose a campaign" subtitle="Each one puts its spells in your slots for you. A day off costs nothing." onClose={onClose}>
      {READY_CAMPAIGNS.map((c) => (
        <div className="book-row" key={c.id}>
          <button className="book-open with-chevron" disabled={Boolean(why(c))} onClick={() => setPicked(c)}>
            <span>
              <span className="pick-name">{c.name}</span>
              <span className="section-note">{why(c) ? why(c) : c.kind === 'plan' ? `${count(c.days.length, 'day')}. ${c.about}` : c.about}</span>
            </span>
            <ChevronRightIcon />
          </button>
        </div>
      ))}
    </Sheet>
  )
}

/** What a campaign holds, before starting it. */
function StartCampaign({ campaign, onBack, onClose }: { campaign: ReadyCampaign; onBack: () => void; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const [spellId, setSpellId] = useState<string>()
  const [missing, setMissing] = useState('')
  const pick = campaign.kind === 'month' && !campaign.catalogId
  const first = nextFirst(state.today)
  const start = (startsOn?: string) => {
    if (pick && !spellId) return setMissing('Pick a spell or ward first.')
    dispatch({ type: 'startRun', campaignId: campaign.id, spellId, startsOn })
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
          <button className="btn primary wide gap-top" onClick={() => start()}>Start today</button>
          {campaign.kind === 'month' ? <button className="btn wide gap-top" onClick={() => start(first)}>Start on {formatDate(first)}</button> : null}
          <button className="btn ghost wide gap-top" onClick={onBack}>Back</button>
        </>
      )}
    >
      {campaign.kind === 'plan' ? (
        <PlanDays days={campaign.days.map((steps, i) => ({ day: i + 1, steps: steps.map((s) => ({ ...s, done: false, skipped: false })) }))} />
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

interface PlanDaysProps {
  days: ReturnType<typeof planOf>
  /** The day that is next, once it is under way. */
  next?: number
  onSkip?: (stepId: string) => void
}

/** Every day of a plan. It is only to look at: the steps are done on Focus. */
function PlanDays({ days, next, onSkip }: PlanDaysProps) {
  return (
    <ol className="plan-days">
      {days.map(({ day, steps }) => {
        const done = steps.some((s) => s.done) && steps.every((s) => s.done || s.skipped)
        return (
          <li className={day === next ? 'plan-day is-next' : 'plan-day'} aria-current={day === next ? 'step' : undefined} key={day}>
            <span className={done ? 'plan-mark is-done' : 'plan-mark'} aria-hidden="true">{done ? <CheckIcon /> : day}</span>
            <div className="plan-body">
              <span className="section-note">Day {day}{day === next ? ', next' : ''}{done ? <span className="sr-only">, done</span> : null}</span>
              {steps.map((s) => (
                <div className="plan-step" key={s.id}>
                  <span>{s.name}{s.skipped ? ' · Left out' : s.done && !done ? ' · Done' : ''}</span>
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

/** A campaign under way. */
function RunSheet({ run, onClose }: { run: CampaignRun; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const [confirming, setConfirming] = useState(false)
  const days = planOf(state, run)
  const left = days.flatMap((d) => d.steps).filter((s) => !s.done && !s.skipped).length
  const dates = runDates(state, run)
  const date = prepareDate(state, run)
  const about = readyCampaign(run.campaignId)?.about
  return (
    <Sheet
      title={run.name}
      subtitle={isMonth(run) ? standing(state, run) : about}
      onClose={onClose}
      footer={<button className="btn primary wide gap-top" onClick={onClose}>Done</button>}
    >
      {hasSpell(state, run) ? null : <p className="section-note block">Its spell isn’t in your Spellbook now, so there’s nothing to prepare. Put it back, or end this campaign.</p>}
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
        <PlanDays days={days} next={nextDay(state, run)?.day} onSkip={left > 1 ? (stepId) => dispatch({ type: 'skipStep', runId: run.id, stepId }) : undefined} />
      )}
      <div className="danger-zone">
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
      </div>
    </Sheet>
  )
}
