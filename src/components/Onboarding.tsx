import { useLayoutEffect, useState } from 'react'
import { CANTRIP_GROUPS, CANTRIPS, FIRST_SPELLS } from '../game/catalog'
import { cantripLimit, getDay, knownCantrips, newId } from '../game/state'
import { useGame } from '../store'
import { Orb } from './Orb'
import { PickList, unsaved } from './PickList'
import { PrepareSheet } from './PrepareSheet'

export function Onboarding({ onFinish }: { onFinish: () => void }) {
  const { state, dispatch } = useGame()
  const [first] = getDay(state, state.today).items
  const [step, setStep] = useState(0)
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [preparing, setPreparing] = useState(false)
  const known = knownCantrips(state)
  const limit = cantripLimit(state)
  const isKnown = (id: string) => known.some((e) => e.cantripId === id)
  const habits = CANTRIPS.filter((c) => state.savedCantrips.includes(c.id))
  const own = state.spells.filter((s) => !s.catalogId)
  const waiting = state.spells.filter((s) => s.id !== first?.spellId).length

  const choices = [
    {
      rows: [
        ...own.map((s) => ({ id: s.id, name: s.name, on: true, onPick: () => dispatch({ type: 'deleteSpell', id: s.id }) })),
        ...FIRST_SPELLS.map((entry) => {
          const picked = state.spells.find((s) => s.catalogId === entry.id)
          return {
            id: entry.id,
            name: entry.name,
            on: Boolean(picked),
            onPick: () =>
              dispatch(picked ? { type: 'deleteSpell', id: picked.id } : { type: 'addFromBook', catalogId: entry.id }),
          }
        }),
      ],
    },
  ]
  const typed = adding ? unsaved(text, choices) : null
  const picked = state.spells.length > 0 || typed !== null

  // A new step starts at its top, however far down the last one was.
  // Newer browsers return a promise from scrollTo, which React would take for a cleanup.
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [step])

  const create = (name: string) => {
    setAdding(false)
    dispatch({ type: 'addSpell', id: newId(), spell: { name } })
  }

  const finish = () => {
    dispatch({ type: 'finishSetup' })
    onFinish()
  }

  return (
    <div className="view" key={step}>
      {step === 0 ? (
        <>
          <div className="day-head">
            <div className="day-date">Spell Slots</div>
            <h1 className="day-line">Even wizards run out of spells</h1>
            <p className="day-sub">
              This is a daily planner with a limit. You get a few slots a day. Put one thing that matters in each, and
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
            You start with one slot. Doing what you planned earns XP, and leveling up gets you more slots, up to five.
          </p>
          <button className="btn primary wide gap-top" onClick={() => setStep(1)}>
            Get started
          </button>
        </>
      ) : null}

      {step === 1 ? (
        <>
          <div className="day-head">
            <h1 className="day-line">What would you like to do?</h1>
            <p className="day-sub">
              Pick a few to choose from, or add your own. A good one fits in a day and has a clear end, like one drawer instead of the whole house.
            </p>
          </div>
          <PickList
            label="Name something you’d like to do"
            groups={choices}
            create={{
              open: adding,
              text,
              onText: setText,
              label: (name) => `Add “${name}”`,
              onCreate: create,
            }}
          />
          <div className="sheet-actions pinned">
            <button className="btn" onClick={() => setAdding(!adding)}>
              {adding ? 'Back to list' : 'Add your own'}
            </button>
            <button
              className={`btn grow ${picked ? 'primary' : 'ghost'}`}
              onClick={() => {
                if (typed) create(typed)
                setStep(picked ? 2 : 3)
              }}
            >
              {picked ? 'Next' : 'Skip for now'}
            </button>
          </div>
        </>
      ) : null}

      {step === 2 ? (
        <>
          <div className="day-head">
            <h1 className="day-line">{first ? 'Today is ready' : 'Now choose one for today'}</h1>
            <p className="day-sub">
              {first
                ? 'A spell in a slot is prepared. When you’ve done it, press and hold it on the Today screen to cast it.'
                : 'Everything you picked is now a spell in your spellbook. You have one slot, so prepare one for today. Tomorrow you can choose another.'}
            </p>
          </div>
          {first ? (
            <div className="slot filled gap-top" data-tier="2">
              <Orb state="ready" />
              <span className="slot-body">
                <span className="slot-name">{first.name}</span>
                <span className="slot-meta">{['Prepared', first.target].filter(Boolean).join(' · ')}</span>
              </span>
            </div>
          ) : (
            <button className="slot empty gap-top" onClick={() => setPreparing(true)}>
              <span className="orb is-empty" aria-hidden="true">+</span>
              <span className="slot-body">
                <span className="slot-name">Prepare a spell</span>
                <span className="slot-meta">1 slot free</span>
              </span>
            </button>
          )}
          {first && waiting > 0 ? (
            <p className="day-sub">
              {waiting === 1 ? 'The other one is' : `The other ${waiting} are`} in your spellbook. You can switch any day, and you
              won’t lose anything.
            </p>
          ) : null}
          {first ? (
            <button className="btn wide gap-top" onClick={() => setPreparing(true)}>
              Change
            </button>
          ) : null}
          <button className={`btn wide gap-top ${first ? 'primary' : 'ghost'}`} onClick={() => setStep(3)}>
            {first ? 'Next' : 'Skip for now'}
          </button>
          {preparing ? <PrepareSheet date={state.today} ownOnly onClose={() => setPreparing(false)} /> : null}
        </>
      ) : null}

      {step === 3 ? (
        <>
          <div className="day-head">
            <h1 className="day-line">Any small habits to keep up?</h1>
            <p className="day-sub">
              Pick as many as interest you. These are cantrips: quick things that come back every day and don’t use a slot.
            </p>
          </div>
          <PickList
            label="Find a cantrip"
            groups={CANTRIP_GROUPS.map(({ name, cantrips }) => {
              const picks = cantrips.filter((c) => habits.includes(c)).length
              return {
                title: name,
                folded: true,
                note: `${cantrips.length} cantrips${picks > 0 ? ` · ${picks} picked` : ''}`,
                rows: cantrips.map((c) => {
                  const on = habits.includes(c)
                  return {
                    id: c.id,
                    name: c.name,
                    on,
                    onPick: () => {
                      if (on && isKnown(c.id)) dispatch({ type: 'unenroll', cantripId: c.id })
                      dispatch({ type: 'saveCantrip', cantripId: c.id, on: !on })
                    },
                  }
                }),
              }
            })}
          />
          <div className="sheet-actions pinned">
            <button
              className={`btn grow ${habits.length > 0 ? 'primary' : 'ghost'}`}
              onClick={() => {
                if (habits.length > limit) return setStep(4)
                // Few enough to start them all, so there is nothing to choose.
                for (const c of habits) dispatch({ type: 'enroll', cantripId: c.id })
                finish()
              }}
            >
              {habits.length === 0 ? 'Skip for now' : habits.length > limit ? 'Next' : 'Go to Today'}
            </button>
          </div>
        </>
      ) : null}

      {step === 4 ? (
        <>
          <div className="day-head">
            <h1 className="day-line">Now choose {limit} to start with</h1>
            <p className="day-sub">
              The rest stay in your spellbook. You can swap them whenever you like, and you won’t lose anything.
            </p>
          </div>
          <PickList
            label="Find a cantrip"
            groups={[
              {
                rows: habits.map((c) => {
                  const on = isKnown(c.id)
                  return {
                    id: c.id,
                    name: c.name,
                    on,
                    disabled: !on && known.length >= limit,
                    onPick: () => dispatch({ type: on ? 'unenroll' : 'enroll', cantripId: c.id }),
                  }
                }),
              },
            ]}
          />
          <button className={`btn wide gap-top ${known.length > 0 ? 'primary' : 'ghost'}`} onClick={finish}>
            {known.length > 0 ? 'Go to Today' : 'Skip for now'}
          </button>
        </>
      ) : null}
    </div>
  )
}
