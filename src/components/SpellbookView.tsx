import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { BOOKS, CANTRIPS, cantripById, type CatalogEntry } from '../game/catalog'
import { addDays } from '../game/date'
import { goalProgress, starterMastery } from '../game/longterm'
import { masteryReviews } from '../game/mastery'
import { cantripInfo, cantripLimit, freeSlots, getDay, isOpen, isRitual, knownCantrips, spellNote, waitingCantrips } from '../game/state'
import type { Item, Spell } from '../game/types'
import { useGame } from '../store'
import { CheckIcon } from '../ui/icons'
import { Campaigns } from './Campaigns'
import { Challenges, ThemedSpells } from './Challenges'
import { Collections, MasteredCount } from './Collections'
import { Mastery } from './Mastery'
import { Records } from './Records'
import { SpellEditor } from './SpellEditor'
import { SpellSheet } from './SpellSheet'

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function DayPicker({ days, onChange }: { days: number[]; onChange: (days: number[]) => void }) {
  return (
    <div className="day-picker" role="group" aria-label="Days">
      {WEEKDAYS.map((label, day) => (
        <button
          type="button"
          className="chip"
          key={label}
          aria-pressed={days.includes(day)}
          onClick={() => onChange(days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort())}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export type Shelf = 'spells' | 'cantrips' | 'learn' | 'progress'

const SHELVES: [Shelf, string][] = [
  ['spells', 'Spells'],
  ['cantrips', 'Cantrips'],
  ['learn', 'Spells to learn'],
  ['progress', 'Progress'],
]

export function SpellbookView({ shelf, onShelf }: { shelf: Shelf; onShelf: (shelf: Shelf) => void }) {
  const { state, dispatch } = useGame()
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [opened, setOpened] = useState<string | null>(null)
  const [text, setText] = useState('')
  const known = knownCantrips(state)
  const later = waitingCantrips(state).flatMap((id) => cantripById(id) ?? [])
  const full = known.length >= cantripLimit(state)

  const today = getDay(state, state.today)
  const next = getDay(state, addDays(state.today, 1))
  const free = freeSlots(state, state.today)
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
      <div className="day-head">
        <h1 className="day-line">Spellbook</h1>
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
            <p className="empty-note gap-top">No spells yet. Write your own, or add some from Spells to learn.</p>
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
                    <h2 className="section-title">Not prepared</h2>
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
          <p className="day-sub">Small things you keep doing. They show up on their days and don't use a slot.</p>
      <section className="section" data-tier="0">
        <div className="section-head">
          <h2 className="section-title">Your cantrips</h2>
          <span className="section-note">{known.length} of {cantripLimit(state)} known</span>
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
                <button className="btn ghost small" onClick={() => dispatch({ type: 'unenroll', cantripId: e.cantripId })}>
                  {learned ? 'Turn back into a spell' : 'Remove'}
                </button>
              </div>
              <p className="section-note">
                {info.finish}
                {e.startsOn > state.today ? '. Starts tomorrow.' : ''}
              </p>
              <DayPicker days={e.days} onChange={(days) => dispatch({ type: 'schedule', cantripId: e.cantripId, days })} />
            </div>
          )
        })}
      </section>
      {full ? <p className="section-note block">You know as many as you can for now. Remove one to add another.</p> : null}
      {later.length > 0 ? (
        <section className="section" data-tier="0">
          <div className="section-head">
            <h2 className="section-title">Saved for later</h2>
          </div>
          {later.map((c) => (
            <CantripOffer key={c.id} entry={c} full={full} saved />
          ))}
        </section>
      ) : null}
      <section className="section" data-tier="0">
        <div className="section-head">
          <h2 className="section-title">Add a cantrip</h2>
        </div>
        {CANTRIPS.filter((c) => !known.some((e) => e.cantripId === c.id) && !later.includes(c)).map((c) => (
          <CantripOffer key={c.id} entry={c} full={full} />
        ))}
      </section>
        </>
      ) : null}

      {shelf === 'learn' ? (
        <>
          <p className="day-sub">Suggestions, in case you want some. They aren't in your spellbook until you add them.</p>

      {abilityOn(state, 'interest') ? <ThemedSpells /> : null}
      {BOOKS.map((book) => (
        <details className="section" key={book.id} open>
          <summary className="section-title">{book.name}</summary>
          {abilityOn(state, 'campaigns') ? <MasteredCount {...starterMastery(state, book.id)} /> : null}
          {book.spells.map((entry) => {
            const have = state.spells.some((s) => s.catalogId === entry.id && !s.archived)
            return (
              <div className="entry" key={entry.id}>
                <span className="book-body">
                  <span className="book-name">{entry.name}</span>
                  <span className="section-note">{entry.finish}</span>
                </span>
                <button className="btn small" disabled={have} onClick={() => dispatch({ type: 'addFromBook', catalogId: entry.id })}>
                  {have ? 'Added' : 'Add'}
                </button>
              </div>
            )
          })}
        </details>
      ))}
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

/** A cantrip that could be added. A saved one can also be taken off the list. */
function CantripOffer({ entry, full, saved }: { entry: CatalogEntry; full: boolean; saved?: boolean }) {
  const { dispatch } = useGame()
  return (
    <div className="entry">
      <span className="book-body">
        <span className="book-name">{entry.name}</span>
        <span className="section-note">{entry.finish}</span>
      </span>
      {full
        ? null
        : (entry.options ?? [null]).map((option) => (
            <button
              className="btn small"
              key={option ?? 'add'}
              aria-label={option ? `Add ${entry.name}, ${option}` : `Add ${entry.name}`}
              onClick={() => dispatch({ type: 'enroll', cantripId: entry.id, option })}
            >
              {option ?? 'Add'}
            </button>
          ))}
      {saved ? (
        <button
          className="btn ghost small"
          aria-label={`Take ${entry.name} off the list`}
          onClick={() => dispatch({ type: 'saveCantrip', cantripId: entry.id, on: false })}
        >
          ×
        </button>
      ) : null}
    </div>
  )
}
