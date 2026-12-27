import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { abilityOn } from '../game/abilities'
import { goalProgress, goalReached } from '../game/longterm'
import { addDays, formatDay, formatLong } from '../game/date'
import { canSwap, cantripLimit, concentratingOn, freeSlots, getDay, hasCast, knownCantrips, lastSpells, planLimit, tiersOf } from '../game/state'
import { XP } from '../game/config'
import { questsToday } from '../game/quests'
import { planFor, runLabel, stepOf } from '../game/campaigns'
import { currentSideQuest } from '../game/sidequests'
import { tipToday } from '../game/messages'
import { milestoneReached } from '../game/milestones'
import { offeredTier } from '../game/tiers'
import type { Item } from '../game/types'
import type { Place } from '../place'
import { useGame } from '../store'
import { count } from '../ui/count'
import { Sheet } from '../ui/Sheet'
import { ChevronDownIcon } from '../ui/icons'
import { Keep, Room } from '../ui/Still'
import { CantripRow } from './CantripRow'
import { CastButton, HoldOffer, offersTap } from './CastButton'
import { Checklist } from './Checklist'
import { ConcentrationView } from './ConcentrationView'
import type { Open } from './Messages'
import { MilestoneNote } from './MilestoneNote'
import { Orb } from './Orb'
import { dayName, PrepareSheet } from './PrepareSheet'
import { Quests } from './Quests'
import { Guide } from './ReadyCampaigns'
import { RepeatPicker } from './RepeatPicker'
import { RestButton, RestDay } from './RestDay'
import { SessionSheet } from './SessionSheet'
import { SpellEditor } from './SpellEditor'
import { MarkFinished, SpellSheet } from './SpellSheet'
import { SubTabs } from './SubTabs'
import { SwapChoice } from './SwapChoice'
import { Tip } from './Tip'
import { TierOffer } from './TierOffer'
import { TierPicker } from './TierPicker'
import { WardsToMark } from './WardsToMark'

/** How much of a ritual's checklist is ready, such as "2 of 3 ready". */
const ready = (item: Item) =>
  item.checklist ? `${item.checklist.filter((t) => t.done).length} of ${item.checklist.length} ready` : null

/** What a prepared spell is up to, in a word. */
const status = (item: Item, focused: boolean, signature: boolean, hinted: boolean) => {
  if (item.done) return `${signature ? 'Signature ' : ''}${item.ward ? 'held' : 'cast'}`.replace(/^./, (c) => c.toUpperCase())
  return focused && !hinted ? 'Concentrating' : item.runId ? null : item.repeat ? 'Repeats' : item.ward || hinted ? null : 'Prepared'
}

/** The heading: an open book, then what is planned, then a count, then permission to stop. */
const dayLine = (items: Item[]) => {
  const total = items.length
  const done = items.filter((i) => i.done).length
  if (total === 0) return 'Your spellbook is open'
  // Kept short enough for one line, so the spells below don't move when the last is cast.
  if (done === total) return 'Done. Take a long rest.'
  // What the day holds until something is done, so no morning opens on a zero.
  if (done === 0) return `${count(total, items.every((i) => i.ward) ? 'ward' : 'spell')} for today`
  return items.some((i) => i.ward) ? `${done} of ${total} done` : `${done} of ${total} spell${total === 1 ? '' : 's'} cast`
}

interface TodayViewProps {
  day: Place['day']
  onDay: (day: Place['day']) => void
  openCantrips: () => void
  /** Goes to a page of any section. */
  open: Open
  openLog: () => void
}

export function TodayView({ day: shown, onDay, openCantrips, open, openLog }: TodayViewProps) {
  const { state, dispatch } = useGame()
  const day = getDay(state, state.today)
  const tomorrow = addDays(state.today, 1)
  const ahead = shown === 'tomorrow'
  const [preparing, setPreparing] = useState(false)
  const [swapping, setSwapping] = useState<Item | null>(null)
  const [casting, setCasting] = useState<string | null>(null)
  const [declined, setDeclined] = useState<string[]>([])
  const [focusing, setFocusing] = useState(false)
  const [managing, setManaging] = useState<string | null>(null)
  const [again, setAgain] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)

  /** Taps in a row that should have been held. Two of them, and a tap is offered instead. */
  const [shorts, setShorts] = useState(0)
  const hold = state.settings.holdToCast
  /** Until the first cast ever, one spell says how. The row keeps that room until the page is next opened. */
  const [learning] = useState(!hasCast(state))
  const hinted = !learning || hasCast(state) ? undefined : day.items.find((i) => !i.done && !i.ward) ?? day.items.find((i) => !i.done)
  const howTo = (item: Item) => `${hold ? 'Press and hold' : 'Tap'} ${item.ward ? 'tonight to mark it' : 'to cast'}`

  const total = day.items.length
  const free = freeSlots(state, state.today)
  const planned = getDay(state, tomorrow)
  const date = ahead ? tomorrow : state.today
  const managed = getDay(state, date).items.find((i) => i.id === managing)
  const castSpell = state.spells.find((s) => s.id === again)
  const resting = Boolean(day.rest)
  const cantripsDone = day.cantrips.filter((c) => c.done).length

  const harder = day.rest ? null : offeredTier(state)
  const milestone = milestoneReached(state)
  const focus = concentratingOn(state)
  /** Everything concentrated on while this page is open. Casting it ends that, which shortens its line. */
  const wasFocus = useRef(new Set<string>())
  if (focus) wasFocus.current.add(focus.id)

  const goals = abilityOn(state, 'goals')
  const spellOf = (item: Item) => state.spells.find((s) => s.id === item.spellId)
  const signature = abilityOn(state, 'signature') ? state.signature : null
  const session = day.items.find((i) => i.id === casting && !i.done)
  const reached = day.items
    .filter((i) => i.done && !declined.includes(i.spellId))
    .flatMap((i) => spellOf(i) ?? [])
    .find((s) => goals && s.goal && !s.goal.finishedOn && goalReached(state, s))

  /** A session of a multi-day spell asks how much was done first. */
  const cast = (item: Item) => {
    setFocusing(false)
    if (!item.done && goals && spellOf(item)?.goal) setCasting(item.id)
    else dispatch({ type: 'toggleItem', itemId: item.id })
  }

  /** The line under a spell's name, in each of the ways it can read. `how` says how to cast it. */
  const details = (item: Item, { done = item.done, focused = item === focus, how }: { done?: boolean; focused?: boolean; how?: string } = {}) =>
    [
      item.ward ? null : how,
      status({ ...item, done }, focused, signature?.spellId === item.spellId, how !== undefined),
      runLabel(state, item),
      item.ward ? 'Ward' : null,
      item.ward && !done ? how ?? 'Mark it tonight or tomorrow' : null,
      item.target,
      done ? null : ready(item),
      item.cue,
    ].filter(Boolean).join(' · ')

  /** Everything the line can say while this page is open, so the row keeps room for the longest. */
  const canSay = (item: Item) => [
    details(item, { done: false }),
    details(item, { done: true }),
    wasFocus.current.has(item.id) ? details(item, { done: false, focused: true }) : null,
    learning ? details(item, { done: false, how: howTo(item) }) : null,
    item.cheer ? `Cast · ${item.cheer}` : null,
  ]

  /** On a rest day they are already folded away with the quests. */
  const foldable = day.cantrips.length > 0 && !resting
  const folded = foldable && state.settings.foldCantrips

  // As Today opens, before it is drawn, so a tip is there from the start and never arrives while the page is in use.
  useLayoutEffect(() => { if (!ahead) dispatch({ type: 'noteTip' }) }, [ahead])

  /** What needs no slot. */
  const small = (
    <>
      <section className="section" data-tier="0">
        {foldable ? (
          <h2>
            <button className="section-head section-fold" aria-expanded={!folded} onClick={() => dispatch({ type: 'setFoldCantrips', value: !folded })}>
              <span className="section-title">Cantrips</span>
              <span className="section-note">{cantripsDone} of {day.cantrips.length} done</span>
              <ChevronDownIcon />
            </button>
          </h2>
        ) : (
          <div className="section-head">
            <h2 className="section-title">Cantrips</h2>
          </div>
        )}
        {folded ? null : day.cantrips.map((c) => (
          <CantripRow cantrip={c} key={c.cantripId} />
        ))}
        {!folded && knownCantrips(state).length < cantripLimit(state) ? (
          <button className="btn ghost small" onClick={openCantrips}>
            Choose cantrips
          </button>
        ) : null}
      </section>
      <Quests open={open} openLog={openLog} />
    </>
  )

  if (focusing && focus) return <ConcentrationView item={focus} onBack={() => setFocusing(false)} onCast={() => cast(focus)} />

  return (
    <div className="view">
      <SubTabs
        section="Focus"
        pages={[['today', 'Today'], ['tomorrow', 'Tomorrow', planned.items.length]]}
        value={shown}
        onChange={onDay}
      />

      {ahead ? (
        <Tomorrow date={tomorrow} onPrepare={() => setPreparing(true)} onManage={setManaging} />
      ) : (
        <>
          <div className="day-head">
            <div className="day-date">{formatLong(state.today)}</div>
            <h2 className="day-line" tabIndex={-1}>
              {resting ? 'A day to rest' : dayLine(day.items)}
            </h2>
          </div>

          <WardsToMark onShort={() => setShorts(shorts + 1)} />

          {resting ? <RestDay date={state.today} onPrepare={() => setPreparing(true)} /> : null}

          <section className="section" aria-label="Prepared spells">
            {day.items.map((item) => (
              <div
                className={`slot filled${item.done ? ' spent' : ''}${signature?.spellId === item.spellId ? ' signature' : ''}`}
                data-tier="2" key={item.id}>
                <CastButton
                  item={item}
                  emblem={signature?.spellId === item.spellId ? signature.art : undefined}
                  asksFirst={goals && Boolean(spellOf(item)?.goal)}
                  onPress={() => {
                    setShorts(0)
                    cast(item)
                  }}
                  onShort={() => setShorts(shorts + 1)}
                  meta={(
                    <Room of={canSay(item)}>
                      {item === hinted ? details(item, { how: howTo(item) })
                        : item.done && item.cheer ? <>{item.ward ? 'Held' : 'Cast'} · <span className="cheer">{item.cheer}</span></>
                        : details(item)}
                    </Room>
                  )}
                />
                <button
                  className={item.done && !spellOf(item) ? 'slot-drop unseen' : 'slot-drop'}
                  aria-label={item.done ? `More for ${item.name}` : `Change ${item.name}`}
                  onClick={() => (item.done ? setAgain(item.spellId) : setManaging(item.id))}
                >
                  <MoreDots />
                </button>
              </div>
            ))}

            <Keep>
              {focus ? (
                <button className="btn wide gap-top" onClick={() => setFocusing(true)}>
                  Back to {focus.name}
                </button>
              ) : null}
            </Keep>

            {total > planLimit(state) ? (
              <p className="section-note block">
                You have {total} spells today, and your limit is {planLimit(state)}. Keep them all, or put some back.
              </p>
            ) : null}

            {resting ? null : <EmptySlot free={free} started={total > 0} onClick={() => setPreparing(true)} />}
            {tipToday(state) === 'campaigns' && !resting ? <Tip id="campaigns" onGo={() => open('spellbook', { shelf: 'quests' }, 'ready')} /> : null}
            {total === 0 && !resting ? <CarryOver date={state.today} onOpen={() => setPreparing(true)} /> : null}
          </section>

          {resting ? (
            <SmallThings started={cantripsDone > 0 || currentSideQuest(state) !== null || questsToday(state).length > 0}>{small}</SmallThings>
          ) : (
            <>
              {small}
              <Keep>{total > 0 && day.items.every((i) => i.done) ? null : <RestButton date={state.today} />}</Keep>
            </>
          )}

          {/* Whatever comes up after a cast goes last, where it pushes nothing. One at a time, so little is covered. */}
          <div className="notes">
            <HoldOffer shorts={shorts} />
            <Keep>{offersTap(state, shorts) ? null : reached?.goal ? (
              <div className="card" role="group" aria-label={`Finish ${reached.name}`}>
                <h2 className="card-title">{reached.name}</h2>
                <p className="day-sub">
                  {goalProgress(state, reached)} of {reached.goal.total} {reached.goal.unit}. Is it finished?
                </p>
                <div className="card-actions">
                  <button className="btn primary small" onClick={() => dispatch({ type: 'finishGoal', spellId: reached.id })}>
                    Yes, finish it
                  </button>
                  <button className="btn ghost small" onClick={() => setDeclined([...declined, reached.id])}>
                    Not yet
                  </button>
                </div>
              </div>
            ) : harder ? <TierOffer entry={harder} /> : milestone ? <MilestoneNote reached={milestone} /> : null}</Keep>
          </div>
        </>
      )}

      {session ? <SessionSheet item={session} onClose={() => setCasting(null)} /> : null}
      {preparing || swapping ? (
        <PrepareSheet
          date={date}
          replacing={swapping ?? undefined}
          onClose={() => {
            setPreparing(false)
            setSwapping(null)
          }}
        />
      ) : null}
      {editing ? <SpellEditor spellId={editing} onClose={() => setEditing(null)} /> : null}
      {castSpell ? (
        <SpellSheet
          spell={castSpell}
          onFocus
          onEdit={() => {
            setAgain(null)
            setEditing(castSpell.id)
          }}
          onClose={() => setAgain(null)}
        />
      ) : null}
      {managed ? (
        <ItemSheet
          item={managed}
          date={date}
          onClose={() => setManaging(null)}
          onSwap={() => {
            setManaging(null)
            setSwapping(managed)
          }}
          onEdit={() => {
            setManaging(null)
            setEditing(managed.spellId)
          }}
          onConcentrate={() => {
            dispatch({ type: 'concentrate', itemId: managed.id })
            setManaging(null)
            setFocusing(true)
          }}
        />
      ) : null}
    </div>
  )
}

/** The dots at the end of a spell, in a round button of their own so they look like one. */
const MoreDots = () => (
  <span className="slot-more" aria-hidden="true">
    <svg viewBox="0 0 20 20" width="20" height="20" fill="currentColor">
      <circle cx="4" cy="10" r="1.75" />
      <circle cx="10" cy="10" r="1.75" />
      <circle cx="16" cy="10" r="1.75" />
    </svg>
  </span>
)

/** On a rest day, what needs no slot is folded away. It opens by itself if some of it was done or taken on. */
function SmallThings({ started, children }: { started: boolean; children: ReactNode }) {
  const [open] = useState(started)
  return (
    <details className="section" open={open}>
      <summary className="section-title">Cantrips and quests</summary>
      {children}
    </details>
  )
}

/** The room left in a day, as a slot you can tap to fill. Once something is prepared it steps back, because the day is already a whole one. */
function EmptySlot({ free, started, onClick }: { free: number; started: boolean; onClick: () => void }) {
  if (free === 0) return null
  if (started)
    return (
      <button className="btn ghost wide gap-top" onClick={onClick}>
        Prepare another
      </button>
    )
  return (
    <button className="slot empty" onClick={onClick}>
      <span className="orb is-empty" aria-hidden="true">+</span>
      <span className="slot-body">
        <span className="slot-name">Prepare a spell</span>
        <span className="slot-meta">{free} slot{free === 1 ? '' : 's'} free</span>
      </span>
    </button>
  )
}

/**
 * Fills a day with what the last one had, then opens the list so any can be unticked.
 * With less room than spells, it leaves the choice to the player.
 */
function CarryOver({ date, onOpen }: { date: string; onOpen: () => void }) {
  const { state, dispatch } = useGame()
  const last = lastSpells(state, date)
  const { items } = getDay(state, date)
  const spells = last?.spells.filter((s) => !items.some((i) => i.spellId === s.id)) ?? []
  const free = freeSlots(state, date)
  if (!last || spells.length === 0 || free === 0) return null
  const fits = spells.length <= free
  const from = dayName(last.from, state.today)
  return (
    <button
      className="btn wide gap-top"
      onClick={() => {
        if (fits) dispatch({ type: 'carryOver', date, spellIds: spells.map((s) => s.id) })
        onOpen()
      }}
    >
      {fits ? `Same as ${from}` : `Choose spells from ${from}`}
    </button>
  )
}

/** Tomorrow's plan, laid out like today's. Nothing in it can be cast yet. */
function Tomorrow({ date, onPrepare, onManage }: { date: string; onPrepare: () => void; onManage: (itemId: string) => void }) {
  const { state } = useGame()
  const { items, rest } = getDay(state, date)
  return (
    <>
      <div className="day-head">
        <div className="day-date with-xp">
          {formatLong(date)}
          {getDay(state, state.today).ahead ? <span className="xp-earned">+{XP.ahead} XP</span> : null}
        </div>
        <h2 className="day-line" tabIndex={-1}>
          {rest ? 'A day to rest' : items.length === 0 ? 'Tomorrow is wide open' : `${items.length} spell${items.length === 1 ? '' : 's'} ready`}
        </h2>
      </div>
      {rest ? <RestDay date={date} onPrepare={onPrepare} /> : null}
      <section className="section" aria-label="Prepared for tomorrow">
        {items.map((item) => (
          <button className="slot" data-tier="2" key={item.id} onClick={() => onManage(item.id)}>
            <Orb state="ready" ward={item.ward} />
            <span className="slot-body">
              <span className="slot-name">{item.name}</span>
              <span className="slot-meta">{[runLabel(state, item) ?? (item.repeat ? 'Repeats' : 'Prepared'), item.ward ? 'Ward' : null, item.target, ready(item), item.cue].filter(Boolean).join(' · ')}</span>
            </span>
            <MoreDots />
          </button>
        ))}
        {rest ? null : (
          <>
            <EmptySlot free={freeSlots(state, date)} started={items.length > 0} onClick={onPrepare} />
            <CarryOver date={date} onOpen={onPrepare} />
          </>
        )}
      </section>
      {rest ? null : <RestButton date={date} />}
    </>
  )
}

interface ItemSheetProps {
  item: Item
  date: string
  onClose: () => void
  onSwap: () => void
  onEdit: () => void
  onConcentrate: () => void
}

/** Everything that can be done with a prepared spell. */
function ItemSheet({ item, date, onClose, onSwap, onEdit, onConcentrate }: ItemSheetProps) {
  const { state, dispatch } = useGame()
  const spell = state.spells.find((s) => s.id === item.spellId)
  const step = stepOf(state, item)
  const run = step && state.runs.find((r) => r.id === item.runId)
  const smaller = spell?.fallback || step?.smaller
  const tiers = spell ? tiersOf(state, spell) : []
  const isToday = date === state.today
  const tomorrow = addDays(state.today, 1)
  const [other, setOther] = useState('')
  /** A full day this was asked to move to. */
  const [fullDay, setFullDay] = useState<string | null>(null)
  const move = (to: string, replace?: string) => {
    const there = getDay(state, to).items.some((i) => i.spellId === item.spellId)
    if (!replace && !there && freeSlots(state, to) === 0) return setFullDay(to)
    dispatch({ type: 'reschedule', itemId: item.id, to, replace })
    onClose()
  }
  const fullName = fullDay ? formatDay(fullDay, state.today).replace('Tomorrow', 'tomorrow') : ''

  return (
    <Sheet title={item.name} subtitle={spell?.notes || step?.how} onClose={onClose}>
      {isToday && !item.ward ? (
        <button className="btn primary wide" onClick={onConcentrate}>
          Concentrate on this
        </button>
      ) : null}
      {getDay(state, date).items.length <= planLimit(state) ? (
        <button className={isToday && !item.ward ? 'btn wide gap-top' : 'btn wide'} onClick={onSwap}>
          Swap for another spell
        </button>
      ) : null}
      {spell && isToday ? (
        <MarkFinished
          spell={spell}
          onDone={() => {
            // Nothing is left to do, so its slot is free again.
            dispatch({ type: 'unprepare', date, itemId: item.id })
            onClose()
          }}
        />
      ) : null}
      <Checklist item={item} date={date} />
      {smaller ? <p className="section-note block">Smaller version: {smaller}</p> : null}
      {run ? <Guide plan={planFor(run)} /> : null}
      {tiers.length > 0 ? (
        <TierPicker
          label={isToday ? 'How much today' : 'How much tomorrow'}
          tiers={tiers}
          value={item.tier ?? spell?.target ?? 1}
          onChange={(tier) => dispatch({ type: 'resize', date, itemId: item.id, tier })}
        />
      ) : null}
      {item.ward ? null : <div className="field">
        <label htmlFor="item-cue">When</label>
        <input
          id="item-cue"
          type="text"
          value={item.cue}
          placeholder="After dinner (optional)"
          onChange={(e) => dispatch({ type: 'setCue', date, itemId: item.id, cue: e.target.value })}
        />
      </div>}
      {isToday ? (
        <div className="field">
          <span className="field-label">Not today?</span>
          <div className="inline-add">
            <button className="btn small" onClick={() => move(tomorrow)}>
              Move to tomorrow
            </button>
            <input
              type="date"
              aria-label="Move to another day"
              min={tomorrow}
              value={other}
              onChange={(e) => setOther(e.target.value)}
            />
            <button className="btn small" disabled={!(other > state.today)} onClick={() => move(other)}>Move</button>
          </div>
          {!fullDay ? null : canSwap(state, fullDay) ? (
            <SwapChoice date={fullDay} label={fullName} onPick={(itemId) => move(fullDay, itemId)} />
          ) : (
            <p className="section-note block" role="status">There’s no room {fullDay === tomorrow ? fullName : `on ${fullName}`}, so it stays with today’s spells.</p>
          )}
        </div>
      ) : null}
      {spell ? <RepeatPicker spell={spell} /> : null}
      <div className="sheet-choices">
        {spell ? <button className="btn small" onClick={onEdit}>{item.ward ? 'Edit ward' : 'Edit spell'}</button> : null}
        <button
          className="btn small"
          onClick={() => {
            dispatch({ type: 'unprepare', date, itemId: item.id })
            onClose()
          }}
        >
          {item.runId || (spell && spell.repeat.length > 0) ? `Skip ${isToday ? 'today' : 'tomorrow'}` : spell ? 'Put back in Spellbook' : 'Remove'}
        </button>
      </div>
    </Sheet>
  )
}
