import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { goalProgress, goalReached } from '../game/longterm'
import { addDays, formatLong } from '../game/date'
import { cantripLimit, concentratingOn, freeSlots, getDay, knownCantrips, planLimit, tiersOf } from '../game/state'
import type { Item } from '../game/types'
import { useGame } from '../store'
import { CheckIcon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import { Checklist } from './Checklist'
import { ConcentrationView } from './ConcentrationView'
import { Orb } from './Orb'
import { Emblem } from './Emblem'
import { PrepareSheet } from './PrepareSheet'
import { SessionSheet } from './SessionSheet'
import { SpellEditor } from './SpellEditor'
import { TierPicker } from './TierPicker'
import { WeekSheet } from './WeekSheet'

/** How much of a ritual's checklist is ready, such as "2/3 ready". */
const ready = (item: Item) =>
  item.checklist ? `${item.checklist.filter((t) => t.done).length}/${item.checklist.length} ready` : null

export function TodayView({ openCantrips }: { openCantrips: () => void }) {
  const { state, dispatch } = useGame()
  const day = getDay(state, state.today)
  const tomorrow = addDays(state.today, 1)
  const [ahead, setAhead] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [swapping, setSwapping] = useState<Item | null>(null)
  const [casting, setCasting] = useState<string | null>(null)
  const [planningWeek, setPlanningWeek] = useState(false)
  const [declined, setDeclined] = useState<string[]>([])
  const [focusing, setFocusing] = useState(false)
  const [managing, setManaging] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)

  const total = day.items.length
  const castCount = day.items.filter((i) => i.done).length
  const free = freeSlots(state, state.today)
  const planned = getDay(state, tomorrow)
  const date = ahead ? tomorrow : state.today
  const managed = getDay(state, date).items.find((i) => i.id === managing)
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
              {total === 0 ? 'No spells prepared' : `${castCount} of ${total} spell${total === 1 ? '' : 's'} cast`}
            </h1>
          </div>

          <section className="section" aria-label="Prepared spells">
            {day.items.map((item) => (
              <div
                className={`slot filled${item.done ? ' spent' : ''}${signature?.spellId === item.spellId ? ' signature' : ''}`}
                data-tier="2" key={item.id}>
                <button
                  className="slot-main"
                  aria-pressed={item.done}
                  onClick={() => cast(item)}
                >
                  {signature?.spellId === item.spellId ? <Emblem art={signature.art} /> : <Orb state={item.done ? 'spent' : 'ready'} />}
                  <span className="slot-body">
                    <span className="slot-name">{item.name}</span>
                    <span className="slot-meta">{[item.done ? (signature?.spellId === item.spellId ? 'Signature cast' : 'Cast') : item === focus ? 'Concentrating' : 'Prepared', item.target, item.done ? null : ready(item), item.cue].filter(Boolean).join(' · ')}</span>
                  </span>
                </button>
                {item.done ? null : (
                  <button className="slot-drop" aria-label={`Change ${item.name}`} onClick={() => setManaging(item.id)}>
                    ⋯
                  </button>
                )}
              </div>
            ))}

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

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Also done</h2>
            </div>
            {day.extras.map((x) => (
              <div className="cantrip done" key={x.id}>
                <span className="cantrip-main">
                  <span className="cantrip-name">{x.name}</span>
                </span>
                <button className="slot-drop" aria-label={`Remove ${x.name}`} onClick={() => dispatch({ type: 'removeExtra', id: x.id })}>
                  ×
                </button>
              </div>
            ))}
            <InlineAdd label="Log something else you did" onAdd={(name) => dispatch({ type: 'addExtra', name })} />
          </section>

        </>
      )}

      {abilityOn(state, 'week') ? (
        <button className="btn ghost wide gap-top" onClick={() => setPlanningWeek(true)}>
          Plan the week
        </button>
      ) : null}

      {planningWeek ? <WeekSheet onClose={() => setPlanningWeek(false)} /> : null}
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

/** Tomorrow's plan, laid out like today's. Nothing in it can be cast yet. */
function Tomorrow({ date, onPrepare, onManage }: { date: string; onPrepare: () => void; onManage: (itemId: string) => void }) {
  const { state } = useGame()
  const items = getDay(state, date).items
  return (
    <>
      <div className="day-head">
        <div className="day-date">{formatLong(date)}</div>
        <h1 className="day-line">
          {items.length === 0 ? 'Nothing planned yet' : `${items.length} spell${items.length === 1 ? '' : 's'} ready`}
        </h1>
      </div>
      <section className="section" aria-label="Prepared for tomorrow">
        {items.map((item) => (
          <button className="slot" data-tier="2" key={item.id} onClick={() => onManage(item.id)}>
            <Orb state="ready" />
            <span className="slot-body">
              <span className="slot-name">{item.name}</span>
              <span className="slot-meta">{['Prepared', item.target, ready(item), item.cue].filter(Boolean).join(' · ')}</span>
            </span>
            <span className="slot-more" aria-hidden="true">⋯</span>
          </button>
        ))}
        <EmptySlot free={freeSlots(state, date)} onClick={onPrepare} />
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
      {isToday ? (
        <button className="btn primary wide" onClick={onConcentrate}>
          Concentrate on this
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
      <div className="field">
        <label htmlFor="item-cue">When</label>
        <input
          id="item-cue"
          type="text"
          value={item.cue}
          placeholder="After dinner (optional)"
          onChange={(e) => dispatch({ type: 'setCue', date, itemId: item.id, cue: e.target.value })}
        />
      </div>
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
        {getDay(state, date).items.length <= planLimit(state) ? (
          <button className="btn small" onClick={onSwap}>Swap</button>
        ) : null}
        {spell ? <button className="btn small" onClick={onEdit}>Edit spell</button> : null}
        <button
          className="btn small"
          onClick={() => {
            dispatch({ type: 'unprepare', date, itemId: item.id })
            onClose()
          }}
        >
          Remove
        </button>
      </div>
    </Sheet>
  )
}

export function InlineAdd({ label, onAdd, disabled }: { label: string; onAdd: (name: string) => void; disabled?: boolean }) {
  const [text, setText] = useState('')
  return (
    <form
      className="inline-add"
      onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim() || disabled) return
        onAdd(text)
        setText('')
      }}
    >
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`${label}…`} aria-label={label} enterKeyHint="done" />
      <button className="btn small" type="submit" disabled={!text.trim() || disabled}>
        Add
      </button>
    </form>
  )
}
