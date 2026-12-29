import { useState, type ReactNode } from 'react'
import { BONUS, LEVELS, XP } from '../game/config'
import { getDay, targetLabel } from '../game/state'
import type { Item } from '../game/types'
import { useGame } from '../store'
import { Room } from '../ui/Still'
import { CantripTally } from './CantripRow'
import { CastButton, HoldOffer } from './CastButton'
import { Orb } from './Orb'
import { PickList } from './PickList'

/* The parts of setup that are tried and not only read. See DECISIONS.md, "Setup teaches by doing". */

/** For trying things during setup. None of it is saved, uses a slot or gives XP. */
export const practice = (name: string, ward?: true): Item => ({ id: name, spellId: name, name, ward, cue: '', target: null, tier: null, done: false, doneAt: null })

/** Today's one slot. `names` is everything that could go in it, so a long name moves nothing. */
function OneSlot({ name, names, empty, filled, room }: { name?: string; names: string[]; empty: string; filled: string; room: string }) {
  return (
    <div className={`slot still ${name ? 'filled' : 'empty'}`} data-tier="2" role="status">
      {name ? <Orb state="ready" /> : <span className="orb is-empty" aria-hidden="true" />}
      <span className="slot-body">
        <span className="slot-name"><Room of={[empty, ...names]}>{name ?? empty}</Room></span>
        <span className="slot-meta"><Room of={[room, filled]}>{name ? filled : room}</Room></span>
      </span>
    </div>
  )
}

/** Questions someone might have now, each with a short answer. */
function Answers({ title, children }: { title: string; children: [string, ReactNode][] }) {
  return (
    <section className="answers">
      <h2 className="section-title">{title}</h2>
      <dl>
        {children.map(([when, what]) => (
          <div key={when}>
            <dt>{when}</dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

const SAMPLE = ['Do one load of laundry', 'Call the dentist', 'Go to the gym', 'Clear out one drawer']

/** The whole idea on a made-up list: one slot, so one thing gets it. */
export function SampleList() {
  const [chosen, setChosen] = useState<string>()
  return (
    <>
      <OneSlot name={chosen} names={SAMPLE} empty="Today’s slot" room="Room for one thing" filled="Today" />
      <section className={chosen ? 'sample chosen' : 'sample'}>
        <h2 className="section-title"><Room of={['Your list', 'The rest can wait']}>{chosen ? 'The rest can wait' : 'Your list'}</Room></h2>
        <PickList
          label="A sample list"
          groups={[{ rows: SAMPLE.map((name) => ({ id: name, name, on: name === chosen, onPick: () => setChosen(name === chosen ? undefined : name) })) }]}
        />
      </section>
    </>
  )
}

/** Chooses the first spell for today. Another tap swaps it, because there is only one slot. */
export function FirstPrepare() {
  const { state, dispatch } = useGame()
  const date = state.today
  const [first] = getDay(state, date).items
  return (
    <>
      <OneSlot name={first?.name} names={state.spells.map((s) => s.name)} empty="Today’s slot" room="Room for one spell" filled="Prepared" />
      <section className="sample">
        <h2 className="section-title">In your spellbook</h2>
        <PickList
          label="Find a spell"
          groups={[{
            rows: state.spells.map((s) => ({
              id: s.id,
              name: s.name,
              note: targetLabel(state, s) ?? undefined,
              on: s.id === first?.spellId,
              onPick: () =>
                dispatch(
                  !first ? { type: 'prepare', date, spellId: s.id }
                  : s.id === first.spellId ? { type: 'unprepare', date, itemId: first.id }
                  : { type: 'swap', date, itemId: first.id, spellId: s.id },
                ),
            })),
          }]}
        />
      </section>
      <Answers title="What happens next">
        {[
          ['Finished it?', `${state.settings.holdToCast ? 'Press and hold' : 'Tap'} it on the Focus tab.`],
          ['Tomorrow', 'The slot is free again. Choose the same spell or another.'],
          ['Busy day?', 'It stays in your spellbook, and you lose nothing.'],
        ]}
      </Answers>
    </>
  )
}

/** The chosen cantrips as Focus will show them. Only a look, so it can't be tapped. */
export function CantripsOnFocus({ names, limit }: { names: string[]; limit: number }) {
  return (
    <section className="on-focus" role="img" aria-label={`On the Focus tab every day: ${names.join(', ') || 'none yet'}`}>
      <h2 className="section-title">On the Focus tab every day</h2>
      {Array.from({ length: limit }, (_, i) => (
        <div className="cantrip" key={i}>
          <span className="cantrip-main">
            <span className={names[i] ? 'cantrip-box' : 'cantrip-box open'} />
            <span className="cantrip-name">{names[i] ?? 'Room for a cantrip'}</span>
          </span>
        </div>
      ))}
    </section>
  )
}

export function CantripAnswers() {
  return (
    <Answers title="What happens next">
      {[
        ['Did one?', 'Tap it. It needs no slot.'],
        ['Tomorrow', 'They start over by themselves.'],
      ]}
    </Answers>
  )
}

const LEVEL_2 = LEVELS[1]

/** A practice run of the first day, to see what each thing gives. */
export function SampleDay({ spell, cantrips }: { spell: string; cantrips: { id: string; name: string }[] }) {
  const [cast, setCast] = useState(false)
  const [done, setDone] = useState<string[]>([])
  const [shorts, setShorts] = useState(0)
  const xp = (cast ? XP.spell + BONUS.day : 0) + done.length * XP.cantrip
  const amount = (n: number, got: boolean) => <span className={got ? 'earns got' : 'earns'}>+{n}<span className="sr-only"> XP</span></span>
  return (
    <>
      <div className="day-xp">
        <p><b>Level 1</b><span role="status">{xp} / {LEVEL_2.xp} XP to level 2</span></p>
        <div className="xp-meter" aria-hidden="true"><div className="xp-fill" style={{ transform: `scaleX(${xp / LEVEL_2.xp})` }} /></div>
      </div>
      <div className={`slot filled${cast ? ' spent' : ''}`} data-tier="2">
        <CastButton
          item={{ ...practice(spell), done: cast }}
          meta={cast ? 'Cast' : 'Prepared'}
          onPress={() => {
            setShorts(0)
            setCast(!cast)
          }}
          onShort={() => setShorts(shorts + 1)}
        />
        {amount(XP.spell, cast)}
      </div>
      <div data-tier="0">
        {cantrips.map(({ id, name }) => (
          <div className="with-xp" key={id}>
            {/* Once each, even for one that can be done several times: this is about what a day adds up to. */}
            <CantripTally
              id={id}
              name={name}
              limit={1}
              done={done.includes(id)}
              times={done.includes(id) ? 1 : 0}
              onCast={() => setDone(done.includes(id) ? done.filter((d) => d !== id) : [...done, id])}
              onUndo={() => {}}
            />
            {amount(XP.cantrip, done.includes(id))}
          </div>
        ))}
      </div>
      <p className={cast ? 'day-bonus got' : 'day-bonus'}>
        <span>Finishing your whole plan</span>
        {amount(BONUS.day, cast)}
      </p>
      <section className="sample">
        <h2 className="section-title">At level 2</h2>
        <div className="level-2" data-tier="2">
          <Orb state="ready" />
          <span className="orb is-locked" aria-hidden="true" />
          <p>You get a second slot, and later levels bring you up to {Math.max(...LEVELS.map((l) => l.slots))}. You never have to fill them all.</p>
        </div>
      </section>
      <div className="notes"><HoldOffer shorts={shorts} /></div>
    </>
  )
}
