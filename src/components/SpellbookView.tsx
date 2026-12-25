import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { BOOKS, cantripById, type CatalogEntry } from '../game/catalog'
import { addDays } from '../game/date'
import { booksLeft, skillPoints } from '../game/market'
import { goalProgress } from '../game/longterm'
import { masteryReviews } from '../game/mastery'
import { cantripInfo, cantripLimit, freeSlots, getDay, isOpen, isRitual, knownCantrips, spellNote, waitingCantrips } from '../game/state'
import type { Item, Spell } from '../game/types'
import { useGame } from '../store'
import { CheckIcon } from '../ui/icons'
import { Campaigns } from './Campaigns'
import { Challenges, ThemedSpells } from './Challenges'
import { Collections } from './Collections'
import { Mastery } from './Mastery'
import { Records } from './Records'
import { ShelfBook } from './ShelfBook'
import { SkillTree } from './SkillTree'
import { SpellEditor } from './SpellEditor'
import { SpellSheet } from './SpellSheet'

export type Shelf = 'spells' | 'cantrips' | 'tree' | 'progress'

const SHELVES: [Shelf, string][] = [
  ['spells', 'Spells'],
  ['cantrips', 'Cantrips'],
  ['tree', 'Tree'],
  ['progress', 'Progress'],
]

export function SpellbookView({ shelf, onShelf }: { shelf: Shelf; onShelf: (shelf: Shelf) => void }) {
  const { state, dispatch } = useGame()
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [opened, setOpened] = useState<string | null>(null)
  const [text, setText] = useState('')
  const known = knownCantrips(state)
  const unused = waitingCantrips(state).flatMap((id) => cantripById(id) ?? [])
  const full = known.length >= cantripLimit(state)

  const today = getDay(state, state.today)
  const next = getDay(state, addDays(state.today, 1))
  const free = freeSlots(state, state.today)
  const points = skillPoints(state)
  const challenges = abilityOn(state, 'interest') || abilityOn(state, 'challenges')
  const progress = challenges || abilityOn(state, 'mastery') || abilityOn(state, 'records')
  const reviews = abilityOn(state, 'mastery') ? masteryReviews(state).length : 0
  const spell = state.spells.find((s) => s.id === opened)
  const found = state.spells.filter((s) => s.name.toLowerCase().includes(text.trim().toLowerCase()))
  const holds = (list: Item[], s: Spell) => list.some((i) => i.spellId === s.id)
  const isPrepared = (s: Spell) => holds(today.items, s) || holds(next.items, s)
  const prepared = found.filter(isPrepared)
  const waiting = found.filter((s) => !isPrepared(s) && !s.archived)
  const away = found.filter((s) => !isPrepared(s) && s.archived)

  const row = (s: Spell) => {
    const item = today.items.find((i) => i.spellId === s.id)
    const note = [progressOf(s), isRitual(s) ? 'Ritual' : '', spellNote(s, state.today), s.learned ? 'Cantrip' : '', s.archived ? 'Archived' : ''].filter(Boolean).join(' · ')
    return (
      <div className="book-row" key={s.id}>
        <button className="book-open" onClick={() => setOpened(s.id)}>
          <span className="pick-name">{s.name}</span>
          {note ? <span className="section-note">{note}</span> : null}
        </button>
        {item ? (
          <span className="on-today">{item.done ? 'Cast' : 'Today'} <CheckIcon /></span>
        ) : holds(next.items, s) ? (
          <span className="on-today">Tomorrow <CheckIcon /></span>
        ) : !isOpen(s) ? null : (
          <button
            className="btn small"
            aria-label={`Prepare ${s.name} for today`}
            // With no slot free, the spell's own sheet offers a swap.
            onClick={() => (free > 0 ? dispatch({ type: 'prepare', date: state.today, spellId: s.id }) : setOpened(s.id))}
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

  return (
    <div className="view">
      <div className="day-head book-head">
        <h1 className="day-line">Spellbook</h1>
        {shelf === 'tree' && booksLeft(state) ? <span className="points">{points} skill point{points === 1 ? '' : 's'}</span> : null}
      </div>

      <div className="segments" role="group" aria-label="Spellbook">
        {SHELVES.filter(([id]) => id !== 'progress' || progress).map(([id, label]) => (
          <button key={id} aria-pressed={shelf === id} onClick={() => onShelf(id)}>
            {label}{id === 'progress' && reviews > 0 ? ` (${reviews})` : ''}
          </button>
        ))}
      </div>

      {shelf === 'spells' ? (
        <>
          <p className="day-sub">
            Everything you might want to do.{' '}
            {free > 0 ? `Tap Prepare to do one today. ${free} slot${free === 1 ? '' : 's'} free.` : "Today's slots are full, so preparing one means swapping."}
          </p>
          <button className="btn wide gap-top" onClick={() => setEditing('new')}>
            New spell
          </button>
          {state.spells.length > 6 ? (
            <input className="pick-search gap-top" value={text} onChange={(e) => setText(e.target.value)} placeholder="Find a spell" aria-label="Find a spell" />
          ) : null}
          {state.spells.length === 0 ? (
            <p className="empty-note gap-top">No spells yet. Write your own, or add some from the Tree.</p>
          ) : (
            <>
              <section className="section">
                <div className="section-head">
                  <h2 className="section-title">Prepared</h2>
                </div>
                {prepared.length === 0 ? <p className="section-note">Nothing prepared for today or tomorrow.</p> : prepared.map(row)}
              </section>
              {waiting.length > 0 ? (
                <section className="section">
                  <div className="section-head">
                    <h2 className="section-title">Known</h2>
                  </div>
                  {waiting.map(row)}
                </section>
              ) : null}
            </>
          )}
          {away.length > 0 ? (
            <details className="section">
              <summary className="section-title">Archived ({away.length})</summary>
              {away.map(row)}
            </details>
          ) : null}
      {abilityOn(state, 'campaigns') ? <Campaigns /> : null}
      {abilityOn(state, 'combinations') ? <Collections list="combinations" /> : null}
      {abilityOn(state, 'books') ? <Collections list="books" onOpen={setOpened} /> : null}
        </>
      ) : null}

      {shelf === 'cantrips' ? (
        <>
          <p className="day-sub">Small things you keep doing. They're on Today every day and don't use a slot.</p>
      <section className="section" data-tier="0">
        <div className="section-head">
          <h2 className="section-title">In use</h2>
          <span className="section-note">{known.length} of {cantripLimit(state)}</span>
        </div>
        {known.length === 0 ? <p className="empty-note">None yet. Pick some below.</p> : null}
        {known.map((e) => {
          const info = cantripInfo(state, e)
          if (!info) return null
          const learned = state.spells.some((s) => s.id === e.cantripId)
          return (
            <div className="known" key={e.cantripId}>
              <div className="planned-row">
                <b>{info.name}</b>
                <button className="btn ghost small" onClick={() => {
                  // It moves to Not in use. A learned one is a spell again instead.
                  if (!learned) dispatch({ type: 'saveCantrip', cantripId: e.cantripId, on: true })
                  dispatch({ type: 'unenroll', cantripId: e.cantripId })
                }}>
                  {learned ? 'Turn back into a spell' : 'Stop using'}
                </button>
              </div>
              {info.finish ? <p className="section-note">{info.finish}</p> : null}
              {e.startsOn > state.today ? <p className="section-note">Starts tomorrow</p> : null}
            </div>
          )
        })}
      </section>
      {full ? <p className="section-note block">You're using as many as you can for now. Stop using one to make room.</p> : null}
      {unused.length > 0 ? (
        <section className="section" data-tier="0">
          <div className="section-head">
            <h2 className="section-title">Not in use</h2>
          </div>
          {unused.map((c) => (
            <CantripOffer key={c.id} entry={c} full={full} saved />
          ))}
        </section>
      ) : null}
      <section className="section" data-tier="0">
        <div className="section-head">
          <h2 className="section-title">Add a cantrip</h2>
        </div>
        {BOOKS.map((book) => {
          const left = book.cantrips.filter((c) => !known.some((e) => e.cantripId === c.id) && !unused.includes(c))
          return left.length === 0 ? null : (
            <ShelfBook key={book.id} shelf="cantrips" title={book.name} note={`${left.length} cantrip${left.length === 1 ? '' : 's'}`}>
              {left.map((c) => <CantripOffer key={c.id} entry={c} full={full} />)}
            </ShelfBook>
          )
        })}
      </section>
        </>
      ) : null}

      {shelf === 'tree' ? (
        <>
          <p className="day-sub">Doing a spell enough opens the harder one beside it.</p>
          <SkillTree onOpen={setOpened} />
          {abilityOn(state, 'interest') ? <ThemedSpells /> : null}
        </>
      ) : null}

      {shelf === 'progress' ? (
        <>
          <p className="day-sub">How your spells are coming along.</p>
          {abilityOn(state, 'mastery') ? <Mastery /> : null}
          {challenges ? <Challenges /> : null}
          {abilityOn(state, 'records') ? <Records /> : null}
        </>
      ) : null}

      {spell ? (
        <SpellSheet
          spell={spell}
          progress={progressOf(spell)}
          onClose={() => setOpened(null)}
          onEdit={() => {
            setOpened(null)
            setEditing(spell.id)
          }}
        />
      ) : null}
      {editing ? <SpellEditor spellId={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
    </div>
  )
}

/** A cantrip that could be used. A saved one can also be taken off the list. */
function CantripOffer({ entry, full, saved }: { entry: CatalogEntry; full: boolean; saved?: boolean }) {
  const { dispatch } = useGame()
  return (
    <div className="entry">
      <span className="book-body">
        <span className="book-name">{entry.name}</span>
        {entry.finish ? <span className="section-note">{entry.finish}</span> : null}
      </span>
      {full
        ? null
        : (entry.options ?? [null]).map((option) => (
            <button
              className="btn small"
              key={option ?? 'add'}
              aria-label={`${saved ? 'Use' : 'Add'} ${entry.name}${option ? `, ${option}` : ''}`}
              onClick={() => dispatch({ type: 'enroll', cantripId: entry.id, option })}
            >
              {option ?? (saved ? 'Use' : 'Add')}
            </button>
          ))}
      {saved ? (
        <button
          className="btn ghost small"
          aria-label={`Take off list: ${entry.name}`}
          onClick={() => dispatch({ type: 'saveCantrip', cantripId: entry.id, on: false })}
        >
          Take off list
        </button>
      ) : null}
    </div>
  )
}
