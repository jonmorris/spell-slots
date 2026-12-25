import { useState } from 'react'
import { CANTRIPS, SPELLS } from '../game/catalog'
import { cantripLimit, getDay, knownCantrips, newId } from '../game/state'
import type { PlanWhen } from '../game/types'
import { useGame } from '../store'
import { InlineAdd } from './TodayView'

export function Onboarding({ onFinish }: { onFinish: () => void }) {
  const { state, dispatch } = useGame()
  const prepared = getDay(state, state.today).items
  const [step, setStep] = useState(0)
  const [planWhen, setPlanWhen] = useState<PlanWhen>('evening')
  const known = knownCantrips(state)

  return (
    <div className="view">
      {step === 0 ? (
        <>
          <div className="day-head">
            <h1 className="day-line">What matters today?</h1>
          </div>
          {prepared.length > 0 ? (
            <p className="empty-note">{prepared[0].name}</p>
          ) : (
            <>
              <InlineAdd
                label="Type one thing"
                onAdd={(name) => dispatch({ type: 'addSpell', id: newId(), spell: { name }, prepare: state.today })}
              />
              <p className="section-note block">Or take one from the books.</p>
              {SPELLS.map((s) => (
                <button className="book-entry" key={s.id} onClick={() => dispatch({ type: 'addFromBook', catalogId: s.id, prepare: state.today })}>
                  {s.name}
                </button>
              ))}
            </>
          )}
          <button className="btn primary wide gap-top" onClick={() => setStep(1)}>
            {prepared.length > 0 ? 'Next' : 'Skip'}
          </button>
        </>
      ) : null}

      {step === 1 ? (
        <>
          <div className="day-head">
            <h1 className="day-line">Pick up to {cantripLimit(state)} cantrips</h1>
            <p className="day-sub">Small things you want to keep doing. They don't use a slot.</p>
          </div>
          {CANTRIPS.map((c) => {
            const on = known.some((e) => e.cantripId === c.id)
            return (
              <button
                className="book-entry"
                key={c.id}
                aria-pressed={on}
                disabled={!on && known.length >= cantripLimit(state)}
                onClick={() => dispatch(on ? { type: 'unenroll', cantripId: c.id } : { type: 'enroll', cantripId: c.id })}
              >
                <span className="book-body">{c.name}</span>
                {on ? <span aria-hidden="true">✓</span> : null}
              </button>
            )
          })}
          <button className="btn primary wide gap-top" onClick={() => setStep(2)}>
            {known.length > 0 ? 'Next' : 'Skip'}
          </button>
        </>
      ) : null}

      {step === 2 ? (
        <>
          <div className="day-head">
            <h1 className="day-line">When do you like to plan?</h1>
            <p className="day-sub">You can change this later.</p>
          </div>
          {(
            [
              ['evening', 'The evening before'],
              ['morning', 'In the morning'],
              ['any', 'Whenever'],
            ] as const
          ).map(([value, label]) => (
            <button className="book-entry" key={value} aria-pressed={planWhen === value} onClick={() => setPlanWhen(value)}>
              <span className="book-body">{label}</span>
              {planWhen === value ? <span aria-hidden="true">✓</span> : null}
            </button>
          ))}
          <button
            className="btn primary wide gap-top"
            onClick={() => {
              dispatch({ type: 'finishSetup', planWhen })
              onFinish()
            }}
          >
            Start
          </button>
        </>
      ) : null}
    </div>
  )
}
