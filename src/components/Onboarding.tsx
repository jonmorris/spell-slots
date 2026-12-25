import { useState } from 'react'
import { CANTRIPS, SPELLS } from '../game/catalog'
import { cantripLimit, getDay, knownCantrips, newId } from '../game/state'
import { useGame } from '../store'
import { Orb } from './Orb'
import { InlineAdd } from './TodayView'

export function Onboarding({ onFinish }: { onFinish: () => void }) {
  const { state, dispatch } = useGame()
  const [first] = getDay(state, state.today).items
  const [step, setStep] = useState(0)
  const known = knownCantrips(state)

  return (
    <div className="view" key={step}>
      {step === 0 ? (
        <>
          <div className="day-head">
            <div className="day-date">Spell Slots</div>
            <h1 className="day-line">You can only do so much in a day</h1>
            <p className="day-sub">
              This is a daily planner with a limit. Each day you get a few slots. Put one thing that matters in each, and
              leave the rest for another day.
            </p>
          </div>
          <div className="first-slots" data-tier="2" role="img" aria-label="One slot open, four still to earn">
            <Orb state="ready" />
            <span className="orb is-locked" />
            <span className="orb is-locked" />
            <span className="orb is-locked" />
            <span className="orb is-locked" />
          </div>
          <p className="day-sub">
            You start with one slot. Doing what you planned earns XP, and as you level up you get more slots, up to five.
          </p>
          <button className="btn primary wide gap-top" onClick={() => setStep(1)}>
            Pick something for today
          </button>
        </>
      ) : null}

      {step === 1 ? (
        <>
          <div className="day-head">
            <h1 className="day-line">{first ? 'That’s your first spell' : 'What’s one thing you want to get done today?'}</h1>
            <p className="day-sub">
              {first
                ? 'A spell is anything you put in a slot. When you’ve done it, tap it on the Today screen to cast it.'
                : 'Big or small, as long as it matters to you. It goes in today’s slot.'}
            </p>
          </div>
          {first ? (
            <div className="slot filled gap-top" data-tier="2">
              <Orb state="ready" />
              <span className="slot-body">
                <span className="slot-name">{first.name}</span>
                <span className="slot-meta">In today’s slot</span>
              </span>
              <button
                className="slot-drop"
                aria-label={`Remove ${first.name}`}
                onClick={() => dispatch({ type: 'deleteSpell', id: first.spellId })}
              >
                ×
              </button>
            </div>
          ) : (
            <>
              <InlineAdd
                label="Call the dentist, finish the report"
                onAdd={(name) => dispatch({ type: 'addSpell', id: newId(), spell: { name }, prepare: state.today })}
              />
              <p className="section-note block">Or pick one of these</p>
              {SPELLS.map((s) => (
                <button className="book-entry" key={s.id} onClick={() => dispatch({ type: 'addFromBook', catalogId: s.id, prepare: state.today })}>
                  {s.name}
                </button>
              ))}
            </>
          )}
          <button className={`btn wide gap-top ${first ? 'primary' : 'ghost'}`} onClick={() => setStep(2)}>
            {first ? 'Next' : 'Skip for now'}
          </button>
        </>
      ) : null}

      {step === 2 ? (
        <>
          <div className="day-head">
            <h1 className="day-line">Any small habits to keep up?</h1>
            <p className="day-sub">
              Pick up to {cantripLimit(state)}. These are cantrips: quick things that come back every day and don’t use a
              slot.
            </p>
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
          <button
            className="btn primary wide gap-top"
            onClick={() => {
              dispatch({ type: 'finishSetup', planWhen: state.planWhen })
              onFinish()
            }}
          >
            Go to Today
          </button>
        </>
      ) : null}
    </div>
  )
}
