import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { SPELLS } from '../game/catalog'
import { formatDay } from '../game/date'
import { freeSlots, getDay, newId, planLimit, spellNote, suggestedTarget, suggestions, targetLabel } from '../game/state'
import type { Item, Spell } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { CombinationOffer } from './CombinationOffer'
import { PickList, type PickRow } from './PickList'

interface PrepareSheetProps {
  date: string
  /** Choosing something takes this one's place, and closes the sheet. */
  replacing?: Item
  /** Leaves out the starter books, for when the player has just been through them. */
  ownOnly?: boolean
  onClose: () => void
}

/** With this few spells, sorting them into groups only gets in the way. */
const FEW = 6

/** Fills a day's slots. Everything stays where it is when it is ticked. */
export function PrepareSheet({ date, replacing, ownOnly, onClose }: PrepareSheetProps) {
  const { state, dispatch } = useGame()
  const items = getDay(state, date).items
  const free = freeSlots(state, date)
  const limit = planLimit(state)
  const when = formatDay(date, state.today).toLowerCase()
  // Fixed while the sheet is open, so an idea doesn't jump to another group once it is ticked.
  const [ideas] = useState(() => SPELLS.filter((e) => !state.spells.some((s) => s.catalogId === e.id && !s.archived)))
  const [adding, setAdding] = useState(false)
  const full = free === 0 && !replacing

  // Worked out as if nothing were prepared yet, so what is ticked keeps its place.
  const offered = suggestions({ ...state, days: { ...state.days, [date]: { ...getDay(state, date), items: [] } } }, date)
  const ideaOf = (spell: Spell) => ideas.some((e) => e.id === spell.catalogId)
  const reasons: [Spell[], string | null][] = [
    [offered.tentative, 'Pencilled in'],
    [offered.campaigns, 'Next in a campaign'],
    [offered.rituals, 'Ritual due'],
    [offered.due, null],
    [offered.recurring, null],
    [offered.unfinished, 'Not finished last time'],
  ]

  const place = (spellId: string) => {
    if (replacing) {
      dispatch({ type: 'swap', date, itemId: replacing.id, spellId })
      onClose()
    } else dispatch({ type: 'prepare', date, spellId })
  }

  const row = (spell: Spell, reason: string | null = null): PickRow => {
    const item = items.find((i) => i.spellId === spell.id)
    const next = suggestedTarget(state, spell)
    return {
      id: spell.id,
      name: spell.name,
      note: [item?.done ? 'Cast' : null, reason, item?.target ?? targetLabel(state, spell), spellNote(spell, state.today)].filter(Boolean).join(' · '),
      on: Boolean(item),
      disabled: item ? item.done : full,
      onPick: () => (item ? dispatch({ type: 'unprepare', date, itemId: item.id }) : place(spell.id)),
      below:
        next && !replacing ? (
          <div className="offer-next">
            <span className="section-note">Ready for {targetLabel(state, spell, next)}?</span>
            <button className="btn small" onClick={() => dispatch({ type: 'updateSpell', id: spell.id, patch: { target: next } })}>
              Yes, raise it
            </button>
            <button className="btn ghost small" onClick={() => dispatch({ type: 'updateSpell', id: spell.id, patch: { declinedTarget: next } })}>
              Not yet
            </button>
          </div>
        ) : null,
    }
  }

  // While swapping, only what could take the place is worth showing.
  const listable = (s: Spell) => !ideaOf(s) && !(replacing && items.some((i) => i.spellId === s.id))
  const suggested = reasons.flatMap(([spells, reason]) => spells.filter(listable).map((s) => row(s, reason)))
  const rest = offered.rest.filter(listable).map((s) => row(s))
  // A finished one-off is no longer offered, but it still holds its slot.
  const listed = new Set([...suggested, ...rest].map((r) => r.id))
  const others = items
    .filter((i) => !replacing && !listed.has(i.spellId) && !state.spells.some((s) => s.id === i.spellId && ideaOf(s)))
    .map((i): PickRow => ({
      id: i.spellId,
      name: i.name,
      note: i.done ? 'Cast' : undefined,
      on: true,
      disabled: i.done,
      onPick: () => dispatch({ type: 'unprepare', date, itemId: i.id }),
    }))

  const few = others.length + suggested.length + rest.length <= FEW

  const books = ideas.map((entry): PickRow => {
    const spell = state.spells.find((s) => s.catalogId === entry.id && !s.archived)
    const item = items.find((i) => i.spellId === spell?.id)
    return {
      id: entry.id,
      name: entry.name,
      note: entry.finish,
      on: Boolean(item),
      disabled: item ? item.done : full,
      onPick: () => {
        // Unticking an idea takes it back out of the spellbook too.
        if (spell && item) dispatch({ type: 'deleteSpell', id: spell.id })
        else {
          if (replacing) dispatch({ type: 'unprepare', date, itemId: replacing.id })
          dispatch({ type: 'addFromBook', catalogId: entry.id, prepare: date })
          if (replacing) onClose()
        }
      },
    }
  })

  return (
    <Sheet
      title={replacing ? `Swap ${replacing.name}` : `Prepare ${when}`}
      subtitle={
        replacing
          ? 'Pick what takes its place.'
          : full
            ? `${limit === 1 ? 'Your slot is' : `All ${limit} slots are`} full. Untick a spell to choose another.`
            : `Tick what you want to do. ${free} of ${limit} slot${limit === 1 ? '' : 's'} free.`
      }
      onClose={onClose}
      footer={
        <div className="sheet-actions">
          <button className="btn" onClick={() => setAdding(!adding)}>{adding ? 'Back to list' : 'New spell'}</button>
          <button className={replacing ? 'btn grow' : 'btn primary grow'} onClick={onClose}>{replacing ? 'Cancel' : 'Done'}</button>
        </div>
      }
    >
      {replacing ? null : (
        <div className="pips" aria-hidden="true">
          {Array.from({ length: Math.max(limit, items.length) }, (_, i) => (
            <span className={i < items.length ? 'pip on' : 'pip'} key={i} />
          ))}
        </div>
      )}
      <PickList
        label="Name your new spell"
        groups={[
          ...(few
            ? [{ title: 'Your spells', rows: [...others, ...suggested, ...rest] }]
            : [
                { title: `Suggested for ${when}`, rows: [...others, ...suggested] },
                { title: 'The rest of your spellbook', rows: rest },
              ]),
          { title: 'Ideas you could add', rows: ownOnly ? [] : books },
        ]}
        create={{
          open: adding,
          label: (name) => (full ? `Save “${name}” for later` : `Add “${name}”`),
          onCreate: (name) => {
            setAdding(false)
            if (replacing) dispatch({ type: 'unprepare', date, itemId: replacing.id })
            dispatch({ type: 'addSpell', id: newId(), spell: { name }, prepare: full ? undefined : date })
            if (replacing) onClose()
          },
        }}
      />
      {!replacing && abilityOn(state, 'combinations') && state.combinations.length > 0 ? (
        <section className="pick-group">
          <h3 className="section-title">Combinations</h3>
          {state.combinations.map((c) => <CombinationOffer key={c.id} combination={c} date={date} />)}
        </section>
      ) : null}
    </Sheet>
  )
}
