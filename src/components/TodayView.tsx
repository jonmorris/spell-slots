import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { goalProgress, goalReached } from '../game/longterm'
import { addDays, formatLong } from '../game/date'
import { cantripLimit, concentratingOn, freeSlots, getDay, hasCast, knownCantrips, lastSpells, planLimit, tiersOf } from '../game/state'
import { XP } from '../game/config'
import { branchOf } from '../game/tree'
import type { GameState, Item } from '../game/types'
import { useGame } from '../store'
import { CheckIcon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import { Checklist } from './Checklist'
import { ConcentrationView } from './ConcentrationView'
import { Orb } from './Orb'
import { Emblem } from './Emblem'
import { dayName, PrepareSheet } from './PrepareSheet'
import { SessionSheet } from './SessionSheet'
import { SideQuest } from './SideQuest'
import { SpellEditor } from './SpellEditor'
import { SpellSheet } from './SpellSheet'
import { TierOffer } from './TierOffer'
import { TierPicker } from './TierPicker'
import { WardsToMark } from './WardsToMark'

/** How much of a ritual's checklist is ready, such as "2/3 ready". */
const ready = (item: Item) =>
  item.checklist ? `${item.checklist.filter((t) => t.done).length}/${item.checklist.length} ready` : null

/** The branch a prepared spell belongs to, for its color and name. A ward has its own. None for a spell the player wrote. */
const branchFor = (state: GameState, item: Item) =>
  item.ward ? { id: 'ward', name: 'Ward' } : branchOf(state.spells.find((s) => s.id === item.spellId)?.catalogId ?? null)

/** What a prepared spell is up to, in a word. */
const status = (item: Item, focused: boolean, signature: boolean) => {
  if (item.done) return `${signature ? 'Signature ' : ''}${item.ward ? 'held' : 'cast'}`.replace(/^./, (c) => c.toUpperCase())
  return focused ? 'Concentrating' : item.ward ? null : 'Prepared'
}

export function TodayView({ openCantrips }: { openCantrips: () => void }) {
  const { state, dispatch } = useGame()
  const day = getDay(state, state.today)
  const tomorrow = addDays(state.today, 1)
  const [ahead, setAhead] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [swapping, setSwapping] = useState<Item | null>(null)
  const [casting, setCasting] = useState<string | null>(null)
  const [declined, setDeclined] = useState<string[]>([])
  const [focusing, setFocusing] = useState(false)
  const [managing, setManaging] = useState<string | null>(null)
  const [again, setAgain] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)

  const total = day.items.length
  const castCount = day.items.filter((i) => i.done).length
  const free = freeSlots(state, state.today)
  const planned = getDay(state, tomorrow)
  const date = ahead ? tomorrow : state.today
  const managed = getDay(state, date).items.find((i) => i.id === managing)
  const castSpell = state.spells.find((s) => s.id === again)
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

  if (focusing && focus) return <ConcentrationView item={focus} onBack={() => setFocusing(false)} onCast={() => cast(focus)} />

  return (
    <div className="view">
      <div className="segments" role="group" aria-label="Day">
        <button aria-pressed={!ahead} onClick={() => setAhead(false)}>Today</button>
        <button aria-pressed={ahead} onClick={() => setAhead(true)}>
          Tomorrow{planned.items.length > 0 ? ` (${planned.items.length})` : ''}
        </button>
      </div>

      {ahead ? (
        <Tomorrow date={tomorrow} onPrepare={() => setPreparing(true)} onManage={setManaging} />
      ) : (
        <>
          <div className="day-head">
            <div className="day-date">{formatLong(state.today)}</div>
            <h1 className="day-line">
              {total === 0 ? 'No spells prepared' : day.items.some((i) => i.ward) ? `${castCount} of ${total} done` : `${castCount} of ${total} spell${total === 1 ? '' : 's'} cast`}
            </h1>
          </div>

          <WardsToMark />

          <section className="section" aria-label="Prepared spells">
            {day.items.map((item) => (
              <div
                className={`slot filled${item.done ? ' spent' : ''}${signature?.spellId === item.spellId ? ' signature' : ''}`}
                data-tier="2" data-branch={branchFor(state, item)?.id} key={item.id}>
                <button
                  className="slot-main"
                  aria-pressed={item.done}
                  onClick={() => cast(item)}
                >
                  {signature?.spellId === item.spellId ? <Emblem art={signature.art} /> : <Orb state={item.done ? 'spent' : 'ready'} ward={item.ward} />}
                  <span className="slot-body">
                    <span className="slot-name">{item.name}</span>
                    <span className="slot-meta">{[status(item, item === focus, signature?.spellId === item.spellId), branchFor(state, item)?.name, item.ward && !item.done ? 'Mark it tonight or tomorrow' : null, item.target, item.done ? null : ready(item), item.cue].filter(Boolean).join(' · ')}</span>
                  </span>
                </button>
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
                {day.items.every((i) => i.ward) ? 'If a ward holds all day, tap it to mark it held.' : 'When you’ve done a spell, tap it to cast it.'}
              </p>
            ) : null}

            <TierOffer />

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
                More is prepared than your limit of {planLimit(state)}. Nothing is removed unless you remove it.
              </p>
            ) : null}

            <EmptySlot free={free} onClick={() => setPreparing(true)} />
            {total === 0 ? <CarryOver date={state.today} onOpen={() => setPreparing(true)} /> : null}
          </section>

          <section className="section" data-tier="0">
            <div className="section-head">
              <h2 className="section-title">Cantrips</h2>
              {day.cantrips.length > 0 ? (
                <span className="section-note">{cantripsDone}/{day.cantrips.length} cantrips</span>
              ) : null}
            </div>
            {day.cantrips.map((c) => (
              <div className={c.done ? 'cantrip done' : 'cantrip'} key={c.cantripId}>
                <button
                  className="cantrip-main"
                  aria-pressed={c.done}
                  onClick={() => dispatch({ type: 'toggleCantrip', cantripId: c.cantripId })}
                >
                  <span className="cantrip-box">{c.done ? <CheckIcon /> : null}</span>
                  <span className="cantrip-name">{c.name}</span>
                </button>
              </div>
            ))}
            {knownCantrips(state).length < cantripLimit(state) ? (
              <button className="btn ghost small" onClick={openCantrips}>
                Choose cantrips
              </button>
            ) : null}
          </section>

          <SideQuest />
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

/** The room left in a day, as a slot you can tap to fill. */
function EmptySlot({ free, onClick }: { free: number; onClick: () => void }) {
  if (free === 0) return null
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
  const items = getDay(state, date).items
  return (
    <>
      <div className="day-head">
        <div className="day-date with-xp">
          {formatLong(date)}
          {getDay(state, state.today).ahead ? <span className="xp-earned">+{XP.ahead} XP</span> : null}
        </div>
        <h1 className="day-line">
          {items.length === 0 ? 'Nothing planned yet' : `${items.length} spell${items.length === 1 ? '' : 's'} ready`}
        </h1>
      </div>
      <section className="section" aria-label="Prepared for tomorrow">
        {items.map((item) => (
          <button className="slot" data-tier="2" data-branch={branchFor(state, item)?.id} key={item.id} onClick={() => onManage(item.id)}>
            <Orb state="ready" ward={item.ward} />
            <span className="slot-body">
              <span className="slot-name">{item.name}</span>
              <span className="slot-meta">{['Prepared', branchFor(state, item)?.name, item.target, ready(item), item.cue].filter(Boolean).join(' · ')}</span>
            </span>
            <MoreDots />
          </button>
        ))}
        <EmptySlot free={freeSlots(state, date)} onClick={onPrepare} />
        <CarryOver date={date} onOpen={onPrepare} />
      </section>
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
  const move = (to: string) => {
    dispatch({ type: 'reschedule', itemId: item.id, to })
    onClose()
  }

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
        </div>
      ) : null}
      <div className="sheet-choices">
        {spell ? <button className="btn small" onClick={onEdit}>{item.ward ? 'Edit ward' : 'Edit spell'}</button> : null}
        <button
          className="btn small"
          onClick={() => {
            dispatch({ type: 'unprepare', date, itemId: item.id })
            onClose()
          }}
        >
          Unprepare
        </button>
      </div>
    </Sheet>
  )
}
