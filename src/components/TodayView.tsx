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
import { WeekSheet } from './WeekSheet'

/** How much of a ritual's checklist is ready, such as "2/3 ready". */
const ready = (item: Item) =>
  item.checklist ? `${item.checklist.filter((t) => t.done).length}/${item.checklist.length} ready` : null

export function TodayView({ openSpellbook }: { openSpellbook: () => void }) {
  const { state, dispatch } = useGame()
  const day = getDay(state, state.today)
  const tomorrow = addDays(state.today, 1)
  const [preparing, setPreparing] = useState<string | null>(null)
  const [casting, setCasting] = useState<string | null>(null)
  const [planningWeek, setPlanningWeek] = useState(false)
  const [declined, setDeclined] = useState<string[]>([])
  const [focusing, setFocusing] = useState(false)
  const [managing, setManaging] = useState<string | null>(null)

  const total = day.items.length
  const castCount = day.items.filter((i) => i.done).length
  const free = freeSlots(state, state.today)
  const planned = getDay(state, tomorrow).items.length
  const managed = day.items.find((i) => i.id === managing)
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
      <div className="day-head">
        <div className="day-date">{formatLong(state.today)}</div>
        <h1 className="day-line">
          {total === 0 ? 'No spells prepared' : `${castCount} of ${total} spell${total === 1 ? '' : 's'} cast`}
        </h1>
        {total > 0 && castCount === total ? <p className="day-sub">Done for today.</p> : null}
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

        {free > 0 ? (
          <button className="btn wide gap-top" onClick={() => setPreparing(state.today)}>
            Prepare a spell
          </button>
        ) : null}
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
          <button className="btn ghost small" onClick={openSpellbook}>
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

      <button className="btn ghost wide gap-top" onClick={() => setPreparing(tomorrow)}>
        {planned > 0 ? `Tomorrow: ${planned} prepared` : 'Prepare tomorrow'}
      </button>

      {abilityOn(state, 'week') ? (
        <button className="btn ghost wide gap-top" onClick={() => setPlanningWeek(true)}>
          Plan the week
        </button>
      ) : null}

      {planningWeek ? <WeekSheet onClose={() => setPlanningWeek(false)} /> : null}
      {session ? <SessionSheet item={session} onClose={() => setCasting(null)} /> : null}
      {preparing ? <PrepareSheet date={preparing} onClose={() => setPreparing(null)} /> : null}
      {managed ? (
        <ItemSheet
          item={managed}
          onClose={() => setManaging(null)}
          onSwap={() => setPreparing(state.today)}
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

interface ItemSheetProps {
  item: Item
  onClose: () => void
  onSwap: () => void
  onConcentrate: () => void
}

function ItemSheet({ item, onClose, onSwap, onConcentrate }: ItemSheetProps) {
  const { state, dispatch } = useGame()
  const spell = state.spells.find((s) => s.id === item.spellId)
  const tiers = spell ? tiersOf(state, spell) : []
  const [date, setDate] = useState(addDays(state.today, 1))
  const remove = () => {
    dispatch({ type: 'unprepare', date: state.today, itemId: item.id })
    onClose()
  }

  return (
    <Sheet title={item.name} onClose={onClose}>
      <button className="btn primary wide" onClick={onConcentrate}>
        Concentrate on this
      </button>
      <Checklist item={item} date={state.today} />
      {spell?.fallback ? <p className="section-note block">Smaller version: {spell.fallback}</p> : null}
      {spell && tiers.length > 0 ? (
        <div className="field">
          <label htmlFor="item-target">Target for this one</label>
          <select
            id="item-target"
            value={item.tier ?? spell.target}
            onChange={(e) => dispatch({ type: 'resize', date: state.today, itemId: item.id, tier: Number(e.target.value) })}
          >
            {tiers.map((t, i) => (
              <option key={t} value={i + 1}>{t}</option>
            ))}
          </select>
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="item-date">Move to</label>
        <div className="inline-add">
          <input id="item-date" type="date" min={addDays(state.today, 1)} value={date} onChange={(e) => setDate(e.target.value)} />
          <button
            className="btn small"
            disabled={!date || date <= state.today}
            onClick={() => {
              dispatch({ type: 'reschedule', itemId: item.id, to: date })
              onClose()
            }}
          >
            Move
          </button>
        </div>
      </div>
      <div className="danger-zone">
        <button
          className="btn small"
          onClick={() => {
            remove()
            onSwap()
          }}
        >
          Swap
        </button>
        <button className="btn ghost small" onClick={remove}>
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
