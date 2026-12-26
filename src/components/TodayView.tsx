import { useState, type ReactNode } from 'react'
import { abilityOn } from '../game/abilities'
import { goalProgress, goalReached } from '../game/longterm'
import { addDays, formatDay, formatLong } from '../game/date'
import { castLimit, canSwap, cantripLimit, concentratingOn, freeSlots, getDay, hasCast, knownCantrips, lastSpells, planLimit, tiersOf, timesCast } from '../game/state'
import { XP } from '../game/config'
import { currentSideQuest } from '../game/sidequests'
import type { CantripRecord, Item } from '../game/types'
import type { Place } from '../place'
import { useGame } from '../store'
import { CheckIcon, PlusIcon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import { CastButton } from './CastButton'
import { Checklist } from './Checklist'
import { ConcentrationView } from './ConcentrationView'
import { Orb } from './Orb'
import { dayName, PrepareSheet } from './PrepareSheet'
import { RepeatPicker } from './RepeatPicker'
import { RestButton, RestDay } from './RestDay'
import { SessionSheet } from './SessionSheet'
import { SideQuest } from './SideQuest'
import { SpellEditor } from './SpellEditor'
import { SpellSheet } from './SpellSheet'
import { SubTabs } from './SubTabs'
import { SwapChoice } from './SwapChoice'
import { TierOffer } from './TierOffer'
import { TierPicker } from './TierPicker'
import { WardsToMark } from './WardsToMark'

/** How much of a ritual's checklist is ready, such as "2/3 ready". */
const ready = (item: Item) =>
  item.checklist ? `${item.checklist.filter((t) => t.done).length}/${item.checklist.length} ready` : null

/** What a prepared spell is up to, in a word. */
const status = (item: Item, focused: boolean, signature: boolean) => {
  if (item.done) return `${signature ? 'Signature ' : ''}${item.ward ? 'held' : 'cast'}`.replace(/^./, (c) => c.toUpperCase())
  return focused ? 'Concentrating' : item.repeat ? 'Repeats' : item.ward ? null : 'Prepared'
}

/** The heading: an open book, then a count, then permission to stop. */
const dayLine = (items: Item[]) => {
  const total = items.length
  const done = items.filter((i) => i.done).length
  if (total === 0) return 'Your spellbook is open'
  // Kept short enough for one line, so the spells below don't move when the last is cast.
  if (done === total) return 'Done. Take a long rest.'
  return items.some((i) => i.ward) ? `${done} of ${total} done` : `${done} of ${total} spell${total === 1 ? '' : 's'} cast`
}

interface TodayViewProps {
  day: Place['day']
  onDay: (day: Place['day']) => void
  openCantrips: () => void
}

export function TodayView({ day: shown, onDay, openCantrips }: TodayViewProps) {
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
  const press = hold ? 'press and hold' : 'tap'

  const total = day.items.length
  const free = freeSlots(state, state.today)
  const planned = getDay(state, tomorrow)
  const date = ahead ? tomorrow : state.today
  const managed = getDay(state, date).items.find((i) => i.id === managing)
  const castSpell = state.spells.find((s) => s.id === again)
  const resting = Boolean(day.rest)
  const cantripsDone = day.cantrips.filter((c) => c.done).length

  const focus = concentratingOn(state)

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

  /** What needs no slot. */
  const small = (
    <>
      <section className="section" data-tier="0">
        <div className="section-head">
          <h2 className="section-title">Cantrips</h2>
          {day.cantrips.length > 0 && !resting ? (
            <span className="section-note">{cantripsDone}/{day.cantrips.length} cantrips</span>
          ) : null}
        </div>
        {day.cantrips.map((c) => (
          <CantripRow cantrip={c} key={c.cantripId} />
        ))}
        {knownCantrips(state).length < cantripLimit(state) ? (
          <button className="btn ghost small" onClick={openCantrips}>
            Choose cantrips
          </button>
        ) : null}
      </section>
      <SideQuest />
    </>
  )

  if (focusing && focus) return <ConcentrationView item={focus} onBack={() => setFocusing(false)} onCast={() => cast(focus)} />

  return (
    <div className="view">
      <SubTabs
        section="Today"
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
                    <Cheered item={item}>
                      {[status(item, item === focus, signature?.spellId === item.spellId), item.ward ? 'Ward' : null, item.ward && !item.done ? 'Mark it tonight or tomorrow' : null, item.target, item.done ? null : ready(item), item.cue].filter(Boolean).join(' · ')}
                    </Cheered>
                  )}
                />
                {item.done && !spellOf(item) ? null : (
                  <button
                    className="slot-drop"
                    aria-label={item.done ? `More for ${item.name}` : `Change ${item.name}`}
                    onClick={() => (item.done ? setAgain(item.spellId) : setManaging(item.id))}
                  >
                    <MoreDots />
                  </button>
                )}
              </div>
            ))}

            {total > 0 && !hasCast(state) ? (
              <p className="section-note block">
                {day.items.every((i) => i.ward) ? `If a ward holds all day, ${press} it to mark it held.` : `When you’ve done a spell, ${press} it to cast it.`}
              </p>
            ) : null}
            {/* Always here, so screen readers notice when it fills. */}
            <div aria-live="polite">
              {hold && shorts >= 2 ? (
                <div className="hold-offer">
                  <p className="section-note">Would you rather tap? You can change it back in Settings.</p>
                  <button className="btn small" onClick={() => dispatch({ type: 'setHoldToCast', value: false })}>
                    Use a tap instead
                  </button>
                </div>
              ) : null}
            </div>

            {resting ? null : <TierOffer />}

            {reached?.goal ? (
              <div className="card" role="group" aria-label={`Finish ${reached.name}`}>
                <h2 className="card-title">{reached.name}</h2>
                <p className="day-sub">
                  {goalProgress(state, reached)} of {reached.goal.total} {reached.goal.unit}. Is it finished?
                </p>
                <div className="card-actions">
                  <button className="btn primary small" onClick={() => dispatch({ type: 'finishGoal', spellId: reached.id })}>
                    Finished
                  </button>
                  <button className="btn ghost small" onClick={() => setDeclined([...declined, reached.id])}>
                    Not yet
                  </button>
                </div>
              </div>
            ) : null}

            {focus ? (
              <button className="btn wide gap-top" onClick={() => setFocusing(true)}>
                Back to {focus.name}
              </button>
            ) : null}

            {total > planLimit(state) ? (
              <p className="section-note block">
                You’ve prepared more than your limit of {planLimit(state)}. They all stay unless you put one back.
              </p>
            ) : null}

            {resting ? null : <EmptySlot free={free} started={total > 0} onClick={() => setPreparing(true)} />}
            {total === 0 && !resting ? <CarryOver date={state.today} onOpen={() => setPreparing(true)} /> : null}
          </section>

          {resting ? (
            <SmallThings started={cantripsDone > 0 || currentSideQuest(state) !== null}>{small}</SmallThings>
          ) : (
            <>
              {small}
              {total > 0 && day.items.every((i) => i.done) ? null : <RestButton date={state.today} />}
            </>
          )}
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

/** A cast spell's details, or in their place the kind word it was cast with. They keep their room, so the row stays the same height. */
function Cheered({ item, children }: { item: Item; children: ReactNode }) {
  if (!item.done || !item.cheer) return <>{children}</>
  return (
    <span className="cheered">
      <span className="cheered-room">{children}</span>
      <span>{item.ward ? 'Held' : 'Cast'} · <span className="cheer">{item.cheer}</span></span>
    </span>
  )
}

/** A cantrip on Today. One that repeats counts up with each tap, until it is done for the day. */
function CantripRow({ cantrip: c }: { cantrip: CantripRecord }) {
  const { state, dispatch } = useGame()
  const times = timesCast(c)
  /** Counts casts here, so each gives a small flash and opening the page gives none. */
  const [flash, setFlash] = useState(0)
  const cast = () => {
    setFlash(limit === 1 && c.done ? 0 : flash + 1)
    dispatch({ type: 'toggleCantrip', cantripId: c.cantripId })
  }
  const spark = flash ? <span className="flash" aria-hidden="true" key={flash} /> : null

  const limit = castLimit(state, c.cantripId)
  if (limit === 1)
    return (
      <div className={c.done ? 'cantrip done' : 'cantrip'}>
        <button className="cantrip-main" aria-pressed={c.done} onClick={cast}>
          <span className="cantrip-box">{c.done ? <CheckIcon /> : null}{spark}</span>
          <span className="cantrip-name">{c.name}</span>
          {/* Cast several times, then set to once a day. A tap takes one back. */}
          {times > 1 ? <span className="cantrip-times">{times} today</span> : null}
        </button>
      </div>
    )

  const finished = times >= limit
  return (
    <div className={['cantrip', finished ? '' : 'repeats', times > 0 ? 'done' : ''].filter(Boolean).join(' ')}>
      {/* Not `disabled`, which would drop the focus of someone using a keyboard. */}
      <button className="cantrip-main" aria-disabled={finished} onClick={finished ? undefined : cast}>
        <span className="cantrip-box">{finished ? <CheckIcon /> : <PlusIcon />}{spark}</span>
        <span className="cantrip-name">{c.name}</span>
        {times > 0 ? <span className="cantrip-times">{times} today</span> : null}
      </button>
      {/* Its place is kept while there is nothing to undo, so the first tap moves nothing. */}
      <button
        className="cantrip-undo"
        style={times > 0 ? undefined : { visibility: 'hidden' }}
        aria-label={`Undo one: ${c.name}`}
        onClick={() => {
          setFlash(0)
          dispatch({ type: 'uncastCantrip', cantripId: c.cantripId })
        }}
      >
        Undo
      </button>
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
      <summary className="section-title">Cantrips and side quests</summary>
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
              <span className="slot-meta">{[item.repeat ? 'Repeats' : 'Prepared', item.ward ? 'Ward' : null, item.target, ready(item), item.cue].filter(Boolean).join(' · ')}</span>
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
    <Sheet title={item.name} subtitle={spell?.notes || undefined} onClose={onClose}>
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
      <Checklist item={item} date={date} />
      {spell?.fallback ? <p className="section-note block">Smaller version: {spell.fallback}</p> : null}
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
            {other > state.today ? <button className="btn small" onClick={() => move(other)}>Move</button> : null}
          </div>
          {!fullDay ? null : canSwap(state, fullDay) ? (
            <SwapChoice date={fullDay} label={fullName} onPick={(itemId) => move(fullDay, itemId)} />
          ) : (
            <p className="section-note block" role="status">There’s no room {fullDay === tomorrow ? fullName : `on ${fullName}`}, so it stays on today.</p>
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
          {!spell ? 'Remove' : spell.repeat.length > 0 ? `Skip ${isToday ? 'today' : 'tomorrow'}` : 'Put back in Spellbook'}
        </button>
      </div>
    </Sheet>
  )
}
