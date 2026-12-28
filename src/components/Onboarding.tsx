import { useLayoutEffect, useRef, useState } from 'react'
import { CANTRIP_GROUPS, CANTRIPS, FIRST_SPELLS } from '../game/catalog'
import { cantripLimit, getDay, knownCantrips, newId } from '../game/state'
import type { Item } from '../game/types'
import { useGame } from '../store'
import { useBack } from '../ui/useBack'
import { CantripTally } from './CantripRow'
import { CastButton, HoldOffer } from './CastButton'
import { Orb } from './Orb'
import { PickList, unsaved } from './PickList'
import { PrepareSheet } from './PrepareSheet'
import { SpellbookView } from './SpellbookView'
import { XpRules } from './XpLog'

/** For trying each kind during setup. None of it is saved, uses a slot or gives XP. */
const practice = (name: string, ward?: true): Item => ({ id: name, spellId: name, name, ward, cue: '', target: null, tier: null, done: false, doneAt: null })
const PRACTICE_SPELL = practice('Take one slow breath')
const PRACTICE_WARD = practice('No social media', true)
const PRACTICE_CANTRIP = { id: 'water', name: 'Drink a glass of water', limit: 8 }

type Step = 'welcome' | 'kinds' | 'pick' | 'prepare' | 'cantrips' | 'choose' | 'spellbook' | 'xp'

/** Android's Back and Escape do the same. They work once for each `useBack`, so every step needs a new one. */
function StepBack({ onBack }: { onBack: () => void }) {
  useBack(onBack)
  return <button className="btn ghost" onClick={onBack}>Back</button>
}

export function Onboarding({ onFinish }: { onFinish: () => void }) {
  const { state, dispatch } = useGame()
  const [first] = getDay(state, state.today).items
  /** The steps seen so far, since some are skipped. The last is the one showing. */
  const [path, setPath] = useState<Step[]>(['welcome'])
  const step = path[path.length - 1]
  const setStep = (next: Step) => setPath([...path, next])
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [preparing, setPreparing] = useState(false)
  const [tried, setTried] = useState({ spell: false, ward: false, cantrip: 0 })
  /** Practice taps that should have been held. */
  const [shorts, setShorts] = useState(0)
  const practicing = tried.spell || tried.ward || tried.cantrip > 0
  const press = state.settings.holdToCast ? 'press and hold' : 'tap'
  const pressFirst = state.settings.holdToCast ? 'Press and hold' : 'Tap'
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
  // Its heading takes focus, so a screen reader says where it is.
  const body = useRef<HTMLDivElement>(null)
  const shown = useRef(step)
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    if (shown.current === step) return
    shown.current = step
    body.current?.querySelector('h1')?.focus({ preventScroll: true })
  }, [step])

  const create = (name: string) => {
    setAdding(false)
    setText('')
    dispatch({ type: 'addSpell', id: newId(), spell: { name } })
  }

  const finish = () => {
    dispatch({ type: 'finishSetup' })
    onFinish()
  }

  /** The button that moves on. It is quiet while moving on would skip the step. */
  const next: Record<Step, { label?: string; ready?: boolean; go: () => void }> = {
    welcome: { label: 'Get started', go: () => setStep('kinds') },
    kinds: { ready: practicing, go: () => setStep('pick') },
    pick: {
      ready: picked,
      go: () => {
        if (typed) create(typed)
        setStep(picked ? 'prepare' : 'cantrips')
      },
    },
    prepare: { ready: Boolean(first), go: () => setStep('cantrips') },
    cantrips: {
      ready: habits.length > 0,
      go: () => {
        if (habits.length > limit) return setStep('choose')
        // Few enough to start them all, so there is nothing to choose.
        for (const c of habits) dispatch({ type: 'enroll', cantripId: c.id })
        setStep('spellbook')
      },
    },
    choose: { ready: known.length > 0, go: () => setStep('spellbook') },
    spellbook: { go: () => setStep('xp') },
    xp: { label: 'Go to Focus', go: finish },
  }
  const { label = 'Next', ready = true, go } = next[step]

  return (
    <div className="setup">
      <div className="view" key={step} ref={body}>
        {step === 'welcome' ? (
          <>
            <div className="day-head">
              <div className="day-date">Spell Slots</div>
              <h1 className="day-line" tabIndex={-1}>Even wizards run out of spells</h1>
              <p className="day-sub">
                This is a daily planner with a limit. You get a few slots a day. Put one thing that matters in each, and
                leave the rest for another day.
              </p>
            </div>
            <div className="first-slots" data-tier="2" role="img" aria-label="1 slot open, 5 more to earn">
              <Orb state="ready" />
              <span className="orb is-locked" />
              <span className="orb is-locked" />
              <span className="orb is-locked" />
              <span className="orb is-locked" />
              <span className="orb is-locked" />
            </div>
            <p className="day-sub">
              You start with one slot. Doing what you planned earns XP, and leveling up gets you more slots, up to six.
            </p>
            <p className="day-sub">
              You never have to fill them all. Finish everything you planned for the day, even if it’s one thing, and you
              get bonus XP.
            </p>
            <p className="section-note gap-top">
              No account needed. What you add is saved in this browser, on this device, and you can back it up in Settings.
            </p>
            <a className="page-link" href={`${import.meta.env.BASE_URL}privacy`}>Privacy</a>
          </>
        ) : null}

        {step === 'kinds' ? (
          <>
            <div className="day-head">
              <h1 className="day-line" tabIndex={-1}>Three kinds of magic</h1>
              <p className="day-sub">Try each one. This is only practice, so nothing is saved.</p>
            </div>
            <section className="kind" data-tier="2">
              <h2>Spells</h2>
              <p>Things to do. Each uses a slot. Take one slow breath, then {press}.</p>
              <div className={`slot filled${tried.spell ? ' spent' : ''}`}>
                <CastButton
                  item={{ ...PRACTICE_SPELL, done: tried.spell }}
                  meta={tried.spell ? 'Cast' : 'Prepared'}
                  onPress={() => {
                    setShorts(0)
                    setTried({ ...tried, spell: !tried.spell })
                  }}
                  onShort={() => setShorts(shorts + 1)}
                />
              </div>
            </section>
            <section className="kind" data-tier="2">
              <h2>Wards</h2>
              <p>Things to hold off from all day. Each uses a slot. Made it through the day? {pressFirst}.</p>
              <div className={`slot filled${tried.ward ? ' spent' : ''}`}>
                <CastButton
                  item={{ ...PRACTICE_WARD, done: tried.ward }}
                  meta={tried.ward ? 'Held' : 'Ward'}
                  onPress={() => {
                    setShorts(0)
                    setTried({ ...tried, ward: !tried.ward })
                  }}
                  onShort={() => setShorts(shorts + 1)}
                />
              </div>
            </section>
            <section className="kind" data-tier="0">
              <h2>Cantrips</h2>
              <p>Quick things that need no slot. Most can be done several times a day. Tap this one a few times.</p>
              <CantripTally
                {...PRACTICE_CANTRIP}
                done={tried.cantrip > 0}
                times={tried.cantrip}
                onCast={() => setTried({ ...tried, cantrip: tried.cantrip + 1 })}
                onUndo={() => setTried({ ...tried, cantrip: tried.cantrip - 1 })}
              />
            </section>
            <div className="notes"><HoldOffer shorts={shorts} /></div>
          </>
        ) : null}

        {step === 'pick' ? (
          <>
            <div className="day-head">
              <h1 className="day-line" tabIndex={-1}>What would you like to do?</h1>
              <p className="day-sub">
                Pick a few to choose from, or add your own. A good one fits in a day and has a clear end, like one drawer instead of the whole house.
              </p>
            </div>
            <button
              className="btn ghost wide"
              onClick={() => {
                setAdding(!adding)
                setText('')
              }}
            >
              {adding ? 'Cancel' : 'Add your own'}
            </button>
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
          </>
        ) : null}

        {step === 'prepare' ? (
          <>
            <div className="day-head">
              <h1 className="day-line" tabIndex={-1}>{first ? 'You’ve prepared your first spell' : 'Now choose one for today'}</h1>
              <p className="day-sub">
                {first
                  ? 'It’s in today’s slot. You’ll find it on the Focus tab.'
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
            {preparing ? <PrepareSheet date={state.today} ownOnly onClose={() => setPreparing(false)} /> : null}
          </>
        ) : null}

        {step === 'cantrips' ? (
          <>
            <div className="day-head">
              <h1 className="day-line" tabIndex={-1}>Any small habits to keep up?</h1>
              <p className="day-sub">
                Pick any cantrips you like. Each takes a minute or two, and they come back every day.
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
          </>
        ) : null}

        {step === 'choose' ? (
          <>
            <div className="day-head">
              <h1 className="day-line" tabIndex={-1}>Now choose {limit} to start with</h1>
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
          </>
        ) : null}

        {step === 'spellbook' ? (
          <>
            <div className="day-head">
              <h1 className="day-line" tabIndex={-1}>A spellbook that grows</h1>
              <p className="day-sub">
                Your spells are kept in the Spellbook tab. On its Skill tree, doing a spell enough days opens a harder
                one, and each new level lets you open a book of new spells.
              </p>
            </div>
            {/* The real screen and not a picture of it, so it can't go out of date. It can't be tapped here. */}
            <div className="peek" role="img" aria-label="The Skill tree in the Spellbook, with rows of spells that lead to harder ones">
              <div ref={(el) => el?.setAttribute('inert', '')}>
                <SpellbookView shelf="tree" onShelf={() => {}} />
              </div>
            </div>
          </>
        ) : null}

        {step === 'xp' ? (
          <>
            <div className="day-head">
              <h1 className="day-line" tabIndex={-1}>What earns XP</h1>
              <p className="day-sub">Tap the bar at the top of any screen to see this again.</p>
            </div>
            <XpRules />
          </>
        ) : null}
      </div>
      <div className="setup-bar" key={`${step} bar`}>
        {path.length > 1 ? <StepBack onBack={() => setPath(path.slice(0, -1))} /> : null}
        <button className={`btn grow${ready ? ' primary' : ''}`} onClick={go}>
          {ready ? label : 'Skip for now'}
        </button>
      </div>
    </div>
  )
}
