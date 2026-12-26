import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { addDays, formatDay } from '../game/date'
import { openSpells } from '../game/books'
import { BOOKS } from '../game/catalog'
import { nextSteps } from '../game/longterm'
import { freeSlots, getDay, lastSpells, newId, planLimit, spellNote, suggestedTarget, suggestions, targetLabel } from '../game/state'
import { isAdded, tiersToAdd } from '../game/tiers'
import type { Item, Spell } from '../game/types'
import { branchOf, isWard } from '../game/tree'
import { useGame } from '../store'
import { count } from '../ui/count'
import { Sheet } from '../ui/Sheet'
import { Keep, Room } from '../ui/Still'
import { CombinationOffer } from './CombinationOffer'
import { PickList, unsaved, type PickGroup, type PickRow } from './PickList'

interface PrepareSheetProps {
  date: string
  /** Choosing something takes this one's place, and closes the sheet. */
  replacing?: Item
  /** Leaves out the starter books, for when the player has just been through them. */
  ownOnly?: boolean
  onClose: () => void
}

/** A day to bring spells from. One further back isn't named, so a gap is never pointed out. */
export const dayName = (from: string, today: string) =>
  from === today ? 'today' : from === addDays(today, -1) ? 'yesterday' : 'last time'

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
  const [ideas] = useState(() => [...tiersToAdd(state), ...openSpells(state).filter((e) => !isAdded(state, e.id))])
  const [before] = useState(() => new Set(state.spells.map((s) => s.id)))
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [ward, setWard] = useState(false)
  const full = free === 0 && !replacing

  // Worked out as if nothing were prepared yet, so what is ticked keeps its place.
  const offered = suggestions({ ...state, days: { ...state.days, [date]: { ...getDay(state, date), items: [] } } }, date)
  const ideaOf = (spell: Spell) => ideas.some((e) => e.id === spell.catalogId)
  const steps = nextSteps(state)
  const from = lastSpells(state, date)?.from

  const place = (spellId: string) => {
    if (replacing) {
      dispatch({ type: 'swap', date, itemId: replacing.id, spellId })
      onClose()
    } else if (offered.last.some((s) => s.id === spellId)) dispatch({ type: 'carryOver', date, spellIds: [spellId] })
    else dispatch({ type: 'prepare', date, spellId })
  }

  const row = (spell: Spell): PickRow => {
    const item = items.find((i) => i.spellId === spell.id)
    const next = suggestedTarget(state, spell)
    return {
      id: spell.id,
      name: spell.name,
      note: [item?.done ? (spell.ward ? 'Held' : 'Cast') : null, spell.ward ? 'Ward' : null, steps.includes(spell.id) ? 'Next in a campaign' : null, item?.target ?? targetLabel(state, spell), spellNote(spell, state.today)].filter(Boolean).join(' · '),
      on: Boolean(item),
      disabled: item ? item.done : full,
      onPick: () => (item ? dispatch({ type: 'unprepare', date, itemId: item.id }) : place(spell.id)),
      below: (
        <Keep>{next && !replacing ? (
          <div className="offer-next">
            <span className="section-note">Ready for {targetLabel(state, spell, next)}?</span>
            <button className="btn small" onClick={() => dispatch({ type: 'updateSpell', id: spell.id, patch: { target: next } })}>
              Yes, raise it
            </button>
            <button className="btn ghost small" onClick={() => dispatch({ type: 'updateSpell', id: spell.id, patch: { declinedTarget: next } })}>
              Not yet
            </button>
          </div>
        ) : null}</Keep>
      ),
    }
  }

  // While swapping, only what could take the place is worth showing.
  const listable = (s: Spell) => !ideaOf(s) && !(replacing && items.some((i) => i.spellId === s.id))
  const rows = (spells: Spell[]) => spells.filter(listable).map(row)
  const last = rows(offered.last)
  const suggested = rows([...offered.campaigns, ...offered.due])
  const rest = rows(offered.rest)
  // An archived or deleted spell is no longer offered, but it still holds its slot.
  const listed = new Set([...last, ...suggested, ...rest].map((r) => r.id))
  const others = items
    .filter((i) => !replacing && !listed.has(i.spellId) && !state.spells.some((s) => s.id === i.spellId && ideaOf(s)))
    .map((i): PickRow => ({
      id: i.spellId,
      name: i.name,
      note: i.done ? (i.ward ? 'Held' : 'Cast') : undefined,
      on: true,
      disabled: i.done,
      onPick: () => dispatch({ type: 'unprepare', date, itemId: i.id }),
    }))

  const few = others.length + last.length + suggested.length + rest.length <= FEW

  const books = ideas.map((entry): PickRow => {
    const spell = state.spells.find((s) => s.catalogId === entry.id && !s.archived)
    const item = items.find((i) => i.spellId === spell?.id)
    return {
      id: entry.id,
      name: entry.name,
      note: isWard(entry.id) ? 'Ward' : entry.finish,
      on: Boolean(item),
      disabled: item ? item.done : full,
      onPick: () => {
        // Unticking an idea takes it back out of the spellbook too. One that was only put away goes back there with its history.
        if (spell && item) dispatch(before.has(spell.id) ? { type: 'updateSpell', id: spell.id, patch: { archived: true } } : { type: 'deleteSpell', id: spell.id })
        else {
          dispatch({ type: 'addFromBook', catalogId: entry.id, prepare: date, replace: replacing?.id })
          if (replacing) onClose()
        }
      },
    }
  })

  const groups: PickGroup[] = [
    { title: from ? `From ${dayName(from, state.today)}` : undefined, rows: last },
    ...(few
      ? [{ title: last.length > 0 ? 'The rest of your spellbook' : 'Your spells', rows: [...others, ...suggested, ...rest] }]
      : [
          { title: `Suggested for ${when}`, rows: [...others, ...suggested] },
          { title: 'The rest of your spellbook', rows: rest },
        ]),
    // One branch at a time, since the whole tree is too long to scan.
    ...BOOKS.map((branch): PickGroup => {
      const rows = ownOnly ? [] : books.filter((b) => branchOf(b.id) === branch)
      return { heading: 'Add from the skill tree', title: branch.name, rows, folded: true, ...(branch.ward ? { note: count(rows.length, 'ward') } : {}) }
    }),
  ]

  // While making a ward, only wards are worth showing.
  const warding = adding && ward
  const isOwnWard = (id: string) => state.spells.some((s) => s.id === id && s.ward)
  const shown: PickGroup[] = warding
    ? [
        { title: 'Your wards', rows: [...others, ...last, ...suggested, ...rest].filter((r) => isOwnWard(r.id)) },
        { title: 'Add from the skill tree', rows: books.filter((b) => isWard(b.id)).map((b) => ({ ...b, note: undefined })) },
      ]
    : groups

  const create = (name: string) => {
    setAdding(false)
    setText('')
    const id = newId()
    dispatch({ type: 'addSpell', id, spell: { name, ward }, prepare: full || replacing ? undefined : date })
    if (replacing) place(id)
  }

  const done = () => {
    const name = adding && !replacing ? unsaved(text, shown) : null
    if (name) create(name)
    onClose()
  }

  const fullLine = `${limit === 1 ? 'Your slot is' : `All ${limit} slots are`} full. Tap a prepared spell to free its slot.`
  const someLine = `${items.length} prepared. Stop here, or add ${free > 1 ? 'up to ' : ''}${free} more.`
  const noneLine = limit === 1 ? 'Choose what you want to do.' : `Choose up to ${limit} spells. Fewer is fine.`

  return (
    <Sheet
      title={replacing ? `Swap ${replacing.name}` : `Prepare ${when}`}
      subtitle={
        replacing
          ? 'Pick what takes its place.'
          : <Room of={[fullLine, someLine, noneLine]}>{full ? fullLine : items.length > 0 ? someLine : noneLine}</Room>
      }
      onClose={onClose}
      footer={
        <div className="sheet-actions">
          <button className="btn" onClick={() => { setAdding(!adding); setWard(false) }}>{adding ? 'Back to list' : 'New spell'}</button>
          <button className={replacing ? 'btn grow' : 'btn primary grow'} onClick={done}>{replacing ? 'Cancel' : 'Done'}</button>
        </div>
      }
    >
      <PickList
        label={ward ? 'Name your ward' : 'Name your new spell'}
        groups={shown}
        create={{
          open: adding,
          text,
          onText: setText,
          label: (name) => (full ? `Save “${name}” for later` : `Add “${name}”`),
          onCreate: create,
          kind: { ward, onChange: setWard },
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
