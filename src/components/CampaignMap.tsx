import { useState, type CSSProperties, type ReactNode } from 'react'
import type { CampaignPlan, CampaignStep } from '../game/campaign-kinds'
import { mapRows } from '../game/campaign-map'
import { unitOf, type PlanDay } from '../game/campaigns'
import { CheckIcon, FlagIcon, HatIcon } from '../ui/icons'

const isDone = ({ steps }: PlanDay) => steps.some((s) => s.done) && steps.every((s) => s.done || s.skipped)

function StepText({ name, step, children }: { name: string; step: CampaignStep; children?: ReactNode }) {
  return (
    <div className="map-step">
      <p className="pick-name">{name}</p>
      {step.how ? <p className="plan-how">{step.how}</p> : null}
      {step.smaller ? <p className="plan-how">Smaller version: {step.smaller}</p> : null}
      {children}
    </div>
  )
}

interface CampaignMapProps {
  plan: CampaignPlan
  /** Every day of it, and what became of each. */
  days: PlanDay[]
  /** The day that is next. None once the campaign is finished. */
  next?: number
  onSkip?: (stepId: string) => void
}

/** A whole plan as a path, and what one of its days holds. It is only to look at: the steps are done on Focus. */
export function CampaignMap({ plan, days, next, onSkip }: CampaignMapProps) {
  const [picked, setPicked] = useState<number | null>(null)
  const here = next ?? days.length
  const shown = days[(picked ?? here) - 1]
  if (!shown) return null
  const unit = unitOf(plan)
  const needs = plan.parts?.filter((p) => p.from <= shown.day).pop()?.needs
  const rows = mapRows(days.length, plan.parts)
  const across = Math.max(...rows.map((r) => r.days.length))
  const passed = (day: number) => next === undefined || day < next
  /** How much of a row's line is behind the player, from 0 to 1. */
  const walked = (row: number[]) => row.length < 2 ? 0 : Math.min(1, Math.max(0, here - row[0]) / (row.length - 1))
  const state = (d: PlanDay) => (d.day === next ? ', next' : isDone(d) ? ', done' : passed(d.day) ? ', left out' : '')

  // Said once for a whole day, and beside a step only when its day is mixed.
  const note = (d: PlanDay, s: PlanDay['steps'][number]) => {
    if (d.steps.every((x) => x.skipped)) return ''
    return s.skipped ? ' · Left out' : s.done && !isDone(d) ? ' · Done' : ''
  }

  return (
    <>
      <div className="map" style={{ '--across': across } as CSSProperties}>
        {rows.map((row, i) => (
          <div className={`map-row${i % 2 ? ' is-back' : ''}${passed(row.days[0]) || row.days[0] === next ? ' is-walked' : ''}`} key={row.days[0]}>
            {row.part ? <h3 className="map-part">{row.part}</h3> : null}
            <ol
              className={i === rows.length - 1 ? 'map-stops is-last' : 'map-stops'}
              style={{ '--stops': row.days.length, '--walked': walked(row.days) } as CSSProperties}
            >
              {row.days.map((day) => {
                const d = days[day - 1]
                const look = [day === next ? 'is-next' : passed(day) ? 'is-walked' : '', isDone(d) ? 'is-done' : '', d === shown ? 'is-shown' : '']
                return (
                  <li className="map-stop" key={day}>
                    <button
                      className={look.filter(Boolean).join(' ')}
                      aria-label={`${unit} ${day}${state(d)}`}
                      aria-current={day === next ? 'step' : undefined}
                      aria-pressed={d === shown}
                      onClick={() => setPicked(day)}
                    >
                      {day === here ? <HatIcon className="map-hat" /> : null}
                      <span className="map-mark">{isDone(d) ? <CheckIcon /> : day === days.length ? <FlagIcon /> : day}</span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>
        ))}
      </div>
      <div className="map-day">
        {days.map((d) => (d === shown ? null : (
          <div className="map-room" aria-hidden="true" key={d.day}>
            <p className="section-note">{unit} {d.day}</p>
            {d.steps.map((s) => <StepText name={s.name} step={s} key={s.id} />)}
          </div>
        )))}
        <div aria-live="polite">
          <p className={shown.day === next ? 'section-note is-next' : 'section-note'}>{unit} {shown.day}{state(shown)}</p>
          {needs ? <p className="section-note block">{needs}</p> : null}
          {shown.steps.map((s) => (
            <StepText name={`${s.name}${note(shown, s)}`} step={s} key={s.id}>
              {onSkip && shown.day === next && !s.done && !s.skipped ? (
                <button
                  className="btn ghost small"
                  aria-label={`Leave out ${s.name}`}
                  onClick={() => {
                    setPicked(null)
                    onSkip(s.id)
                  }}
                >
                  Leave out
                </button>
              ) : null}
            </StepText>
          ))}
        </div>
      </div>
      <p className="section-note block">Tap any {unit.toLowerCase()} to see what’s in it.</p>
    </>
  )
}

/** The same path in a line, for a campaign's row. The text beside it says the same, so it is hidden from screen readers. */
export function CampaignLine({ length, next }: { length: number; next: number }) {
  const step = length > 14 ? 8 : length > 7 ? 12 : 18
  return (
    <svg className="map-line" viewBox={`0 0 ${(length - 1) * step + 8} 8`} style={{ width: (length - 1) * step + 8 }} aria-hidden="true">
      {Array.from({ length }, (_, i) => (
        <circle className={i + 1 < next ? 'is-walked' : i + 1 === next ? 'is-next' : undefined} cx={i * step + 4} cy="4" r={i + 1 === next ? 4 : 2.5} key={i} />
      ))}
    </svg>
  )
}
