import { useMemo, useState } from 'react'
import { abilityOn } from '../game/abilities'
import { addDays, formatDay } from '../game/date'
import { booksLeft, skillPoints } from '../game/books'
import { collectionMastery, goalProgress } from '../game/longterm'
import { masteryReviews } from '../game/mastery'
import { canSwap, freeSlots, getDay, isOpen, isRitual, newId, ownCantrips, preparedLater, spellNote } from '../game/state'
import type { Collection, Item, Spell } from '../game/types'
import type { Place } from '../place'
import { useGame } from '../store'
import { CheckIcon, ShieldIcon } from '../ui/icons'
import { CantripList, MoreCantrips, NewCantrip } from './CantripShelf'
import { ThemedSpells } from './Challenges'
import { CollectionEditor, MasteredCount } from './Collections'
import { CombinationRow } from './CombinationOffer'
import { MasteryReviews } from './Mastery'
import { NewSomething, type Something } from './NewSomething'
import { QuestShelf, type Kind } from './QuestShelf'
import { SkillTree } from './SkillTree'
import { SpellEditor } from './SpellEditor'
import { SpellSheet } from './SpellSheet'
import { SubTabs } from './SubTabs'

type Shelf = Place['shelf']
type List = 'combinations' | 'books'

const SHELVES: [Shelf, string][] = [
  ['spells', 'Spells'],
  ['quests', 'Quests'],
  ['tree', 'Skill tree'],
]

interface SpellbookViewProps {
  shelf: Shelf
  onShelf: (shelf: Shelf) => void
  /** Something to start straight away on Quests, when a tip or message led here. */
  start?: Kind | null
}

export function SpellbookView({ shelf, onShelf, start = null }: SpellbookViewProps) {
  const { state, dispatch } = useGame()
  const [starting, setStarting] = useState(start)
  const [editing, setEditing] = useState<string | null>(null)
  const [adding, setAdding] = useState<Something | 'choose' | null>(null)
  const [grouping, setGrouping] = useState<{ list: List; collection: Collection } | null>(null)
  /** The filter on Spells: wards, or the id of a collection. Cantrips are a shelf of their own, so a refresh keeps it. */
  const [only, setOnly] = useState<string | null>(null)
  const [opened, setOpened] = useState<string | null>(null)
  const [text, setText] = useState('')

  const today = getDay(state, state.today)
  const tomorrow = addDays(state.today, 1)
  const next = getDay(state, tomorrow)
  const free = freeSlots(state, state.today)
  // With everything today cast there is nothing to swap, and a rest day is left alone, so Prepare is for tomorrow.
  const forTomorrow = Boolean(today.rest) || (free === 0 && !canSwap(state, state.today))
  const room = forTomorrow ? freeSlots(state, tomorrow) : free
  const when = forTomorrow ? 'tomorrow' : 'today'
  const slots = room > 0 ? `${room} slot${room === 1 ? '' : 's'} free` : 'today is full'
  /** What Prepare does now, beside the title and never on a line of its own, because it changes as slots fill. */
  const standing = (!forTomorrow ? slots : room > 0 ? `Preparing for tomorrow · ${slots}` : 'both days are full').replace(/^./, (c) => c.toUpperCase())
  const points = skillPoints(state)
  const spell = state.spells.find((s) => s.id === opened)
  const collections = abilityOn(state, 'books') ? state.books : []
  const collection = collections.find((c) => c.id === only)
  const wards = state.spells.some((s) => s.ward && !s.archived)
  const wardsOnly = only === 'wards' && wards
  const all = !collection && !wardsOnly
  const matches = (name: string) => name.toLowerCase().includes(text.trim().toLowerCase())
  const holds = (list: Item[], s: Spell) => list.some((i) => i.spellId === s.id)
  const isPrepared = (s: Spell) => holds(today.items, s) || holds(next.items, s)
  // One learned as a cantrip is listed with those, unless it is still in a slot.
  const found = state.spells.filter((s) => (!s.learned || isPrepared(s)) && matches(s.name) && (!wardsOnly || s.ward) && (!collection || collection.members.some((m) => m.id === s.id)))
  const combinations = all && abilityOn(state, 'combinations') ? state.combinations.filter((c) => matches(c.name)) : []
  const inCollection = collection?.members.map((m) => m.id)
  const cantrips = wardsOnly ? [] : ownCantrips(state).filter((c) => matches(c.name) && (!inCollection || inCollection.includes(c.id)))
  // Sorted when the list opens or a pop-up closes, so a row stays under the finger that prepares it.
  const popUp = opened ?? editing ?? adding ?? grouping
  const sorted = useMemo(() => new Set(state.spells.filter(isPrepared).map((s) => s.id)), [popUp, shelf, only, text, state.today])
  const prepared = found.filter((s) => sorted.has(s.id))
  const waiting = found.filter((s) => !sorted.has(s.id) && (!s.archived || isPrepared(s)))
  const away = found.filter((s) => !sorted.has(s.id) && s.archived && !isPrepared(s))

  const row = (s: Spell) => {
    const item = today.items.find((i) => i.spellId === s.id)
    const later = preparedLater(state, s.id)
    const note = [later ? `Prepared for ${formatDay(later, state.today)}` : '', progressOf(s), isRitual(s) ? 'Ritual' : '', spellNote(s, state.today), s.archived ? 'Archived' : ''].filter(Boolean).join(' · ')
    return (
      <div className="book-row" key={s.id}>
        <button className="book-open" onClick={() => setOpened(s.id)}>
          <span className="pick-name">{s.name}</span>
          {s.ward || note ? (
            <span className="section-note">
              {s.ward ? <><ShieldIcon className="ward-mark" />Ward</> : null}
              {s.ward && note ? ' · ' : ''}{note}
            </span>
          ) : null}
        </button>
        {item ? (
          <span className={item.done ? 'on-today is-done' : 'on-today'}>{item.done ? (item.ward ? 'Held' : 'Cast') : 'Today'} <CheckIcon /></span>
        ) : holds(next.items, s) ? (
          <span className="on-today">Tomorrow <CheckIcon /></span>
        ) : !isOpen(s) ? null : (
          <button
            className="btn small"
            aria-label={`Prepare ${s.name} for ${when}`}
            // With no slot free, the spell's own sheet offers a swap.
            onClick={() => (room > 0 ? dispatch({ type: 'prepare', date: forTomorrow ? tomorrow : state.today, spellId: s.id }) : setOpened(s.id))}
          >
            Prepare
          </button>
        )}
      </div>
    )
  }

  const progressOf = (spell: Spell) =>
    spell.goal && abilityOn(state, 'goals')
      ? `${goalProgress(state, spell)}/${spell.goal.total} ${spell.goal.unit}${spell.goal.finishedOn ? ', finished' : ''}`
      : ''

  const show = (to: Shelf, filter: string | null = null) => {
    setOnly(filter)
    setStarting(null)
    if (to !== shelf) onShelf(to)
  }
  const filter = (label: string, on: boolean, press: () => void, key = label) => (
    <button key={key} aria-pressed={on} onClick={press}>{label}</button>
  )
  // One just added stays where it was tapped, for the same reason.
  const had = useMemo(() => state.savedCantrips, [popUp, shelf, state.today])
  const justAdded = state.savedCantrips.filter((id) => !had.includes(id))
  const onSpells = shelf === 'spells' || shelf === 'cantrips'
  // Stays while there is something typed, so it can always be cleared.
  const searchable = state.spells.length > 6 || text !== ''

  return (
    <div className="view">
      <SubTabs
        section="Spellbook"
        pages={SHELVES.map(([id, label]) => [id, label, id === 'spells' ? masteryReviews(state).length : 0])}
        value={onSpells ? 'spells' : shelf}
        onChange={(to) => {
          setText('')
          show(to)
        }}
      />

      {onSpells ? (
        <>
          <div className="book-tools">
            {searchable ? (
              <input className="pick-search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Find a spell or cantrip" aria-label="Find a spell or cantrip" />
            ) : null}
            <button className="btn" aria-haspopup="dialog" onClick={() => setAdding('choose')}>
              {searchable ? 'New' : 'New spell, ward or cantrip'}
            </button>
          </div>
          <div className="filters" role="group" aria-label="Show">
            {filter('All', shelf === 'spells' && all, () => show('spells'))}
            {wards ? filter('Wards', shelf === 'spells' && wardsOnly, () => show('spells', 'wards')) : null}
            {filter('Cantrips', shelf === 'cantrips', () => show('cantrips'))}
            {collections.map((c) => filter(c.name, shelf === 'spells' && c === collection, () => show('spells', c.id), c.id))}
          </div>
          <MasteryReviews />
        </>
      ) : null}

      {shelf === 'spells' ? (
        <>
          {collection && abilityOn(state, 'campaigns') ? <MasteredCount {...collectionMastery(state, collection)} /> : null}
          {all && state.spells.length === 0 ? (
            <p className="empty-note gap-top">Blank pages. Write a spell of your own, or add some from the Skill tree.</p>
          ) : text.trim() && found.length + combinations.length + cantrips.length === 0 ? (
            <p className="empty-note gap-top">Nothing matches.</p>
          ) : collection && found.length + cantrips.length === 0 ? (
            <p className="empty-note gap-top">An empty shelf. Edit the collection to choose what goes here.</p>
          ) : null}
          {prepared.length > 0 || (!text.trim() && found.length > 0) ? (
            <section className="section">
              <div className="section-head">
                <h2 className="section-title">Prepared</h2>
                <span className="section-note">{standing}</span>
              </div>
              {prepared.length === 0 ? <p className="section-note">{found.some(isPrepared) ? 'What you just prepared is marked below.' : all ? 'Spells you prepare show up here.' : 'None of these are prepared.'}</p> : prepared.map(row)}
            </section>
          ) : null}
          {waiting.length + combinations.length > 0 ? (
            <section className="section">
              <div className="section-head">
                <h2 className="section-title">Known</h2>
              </div>
              {combinations.map((c) => (
                <CombinationRow
                  key={c.id}
                  combination={c}
                  date={forTomorrow ? tomorrow : state.today}
                  label={when}
                  onEdit={() => setGrouping({ list: 'combinations', collection: c })}
                />
              ))}
              {waiting.map(row)}
            </section>
          ) : null}
          {cantrips.length > 0 || (all && !text.trim()) ? (
            <CantripList title="Cantrips" text={text} ids={inCollection} onEditSpell={setEditing}>
              {all ? (
                <button className="btn ghost small gap-top" onClick={() => {
                  show('cantrips')
                  window.scrollTo(0, 0)
                }}>
                  More cantrips
                </button>
              ) : null}
            </CantripList>
          ) : null}
          {away.length > 0 ? (
            <details className="section">
              <summary className="section-title">Archived ({away.length})</summary>
              {away.map(row)}
            </details>
          ) : null}
          {collection ? (
            <button className="btn ghost small gap-top" onClick={() => setGrouping({ list: 'books', collection })}>
              Edit collection
            </button>
          ) : null}
        </>
      ) : null}

      {shelf === 'cantrips' ? (
        <>
          <CantripList title="Your cantrips" text={text} waiting={justAdded} onEditSpell={setEditing} />
          <MoreCantrips text={text} added={justAdded} />
        </>
      ) : null}

      {shelf === 'quests' ? <QuestShelf start={starting} /> : null}

      {shelf === 'tree' ? (
        <>
          <p className="day-sub">
            Practice a spell to earn a harder one.
            {booksLeft(state) ? <> <span className="points">{points} skill point{points === 1 ? '' : 's'}</span></> : null}
          </p>
          <SkillTree onOpen={setOpened} />
          {abilityOn(state, 'interest') ? <ThemedSpells /> : null}
        </>
      ) : null}

      {spell ? (
        <SpellSheet
          spell={spell}
          progress={progressOf(spell)}
          onTree={shelf === 'tree'}
          onClose={() => setOpened(null)}
          onEdit={() => {
            setOpened(null)
            setEditing(spell.id)
          }}
        />
      ) : null}
      {editing ? <SpellEditor spellId={editing} onClose={() => setEditing(null)} /> : null}

      {adding === 'choose' ? (
        <NewSomething
          onClose={() => setAdding(null)}
          onPick={(kind) => {
            const list: List | null = kind === 'combination' ? 'combinations' : kind === 'collection' ? 'books' : null
            setAdding(list ? null : kind)
            if (list) setGrouping({ list, collection: { id: newId(), name: '', members: [] } })
          }}
        />
      ) : null}
      {adding === 'spell' || adding === 'ward' ? <SpellEditor spellId={null} startAsWard={adding === 'ward'} onClose={() => setAdding(null)} /> : null}
      {adding === 'cantrip' ? <NewCantrip onClose={() => setAdding(null)} /> : null}
      {grouping ? <CollectionEditor {...grouping} onClose={() => setGrouping(null)} /> : null}
    </div>
  )
}
