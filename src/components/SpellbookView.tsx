import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { BOOKS } from '../game/catalog'
import { goalProgress, starterMastery } from '../game/longterm'
import { cantripInfo, cantripLimit, isRitual, knownCantrips } from '../game/state'
import type { Spell } from '../game/types'
import { useGame } from '../store'
import { Campaigns } from './Campaigns'
import { Collections, MasteredCount } from './Collections'
import { SpellEditor } from './SpellEditor'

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

function repeats(spell: Spell): string {
  const r = spell.recurrence
  if (r.kind === 'daily') return 'daily'
  if (r.kind === 'weekly') return r.days.map((d) => WEEKDAYS[d]).join(', ')
  if (r.kind === 'monthly') return `monthly on day ${r.day}`
  if (r.kind === 'yearly') return `yearly on ${new Date(2000, r.month - 1, r.day).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}`
  return ''
}

export function SpellbookView() {
  const { state, dispatch } = useGame()
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const known = knownCantrips(state)
  const full = known.length >= cantripLimit(state)

  const progressOf = (spell: Spell) =>
    spell.goal && abilityOn(state, 'goals')
      ? `${goalProgress(state, spell)}/${spell.goal.total} ${spell.goal.unit}${spell.goal.finishedOn ? ', finished' : ''}`
      : ''

  return (
    <div className="view">
      <div className="day-head">
        <h1 className="day-line">Spellbook</h1>
      </div>

      <button className="btn primary wide" onClick={() => setEditing('new')}>
        New spell
      </button>

      <section className="section">
        {state.spells.length === 0 ? <p className="empty-note">No spells yet.</p> : null}
        {[...state.spells]
          .sort((a, b) => Number(a.archived) - Number(b.archived))
          .map((spell) => (
            <button className={spell.archived ? 'book-entry archived' : 'book-entry'} key={spell.id} onClick={() => setEditing(spell.id)}>
              <span className="book-body">
                <span className="book-name">{spell.name}</span>
                <span className="book-meta section-note">
                  {[progressOf(spell), isRitual(spell) ? 'ritual' : '', repeats(spell), spell.due ? `due ${spell.due}` : '', spell.doneOn ? 'done' : '', spell.learned ? 'cantrip' : '', spell.archived ? 'archived' : '']
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
            </button>
          ))}
      </section>

      <section className="section" data-tier="0">
        <div className="section-head">
          <h2 className="section-title">Your cantrips</h2>
          <span className="section-note">{known.length} of {cantripLimit(state)} known</span>
        </div>
        {known.length === 0 ? <p className="empty-note">Pick some from the books below.</p> : null}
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

      {abilityOn(state, 'campaigns') ? <Campaigns /> : null}
      {abilityOn(state, 'combinations') ? <Collections list="combinations" /> : null}
      {abilityOn(state, 'books') ? <Collections list="books" onOpen={setEditing} /> : null}

      {BOOKS.map((book) => (
        <details className="section" key={book.id}>
          <summary className="section-title">{book.name}</summary>
          {abilityOn(state, 'campaigns') ? <MasteredCount {...starterMastery(state, book.id)} /> : null}
          <h3 className="section-note block">Cantrips</h3>
          {book.cantrips.map((entry) => {
            const have = known.some((e) => e.cantripId === entry.id)
            return (
              <div className="entry" key={entry.id}>
                <span className="book-body">
                  <span className="book-name">{entry.name}</span>
                  <span className="section-note">{entry.finish} · {entry.cadence}</span>
                </span>
                {(have || full ? [null] : (entry.options ?? [null])).map((option) => (
                  <button
                    className="btn small"
                    key={option ?? 'add'}
                    disabled={have || full}
                    onClick={() => dispatch({ type: 'enroll', cantripId: entry.id, option })}
                  >
                    {have ? 'Known' : full ? 'Full' : (option ?? 'Add')}
                  </button>
                ))}
              </div>
            )
          })}
          <h3 className="section-note block">Spells</h3>
          {book.spells.map((entry) => {
            const have = state.spells.some((s) => s.catalogId === entry.id && !s.archived)
            return (
              <div className="entry" key={entry.id}>
                <span className="book-body">
                  <span className="book-name">{entry.name}</span>
                  <span className="section-note">{entry.finish} · {entry.cadence}</span>
                </span>
                <button className="btn small" disabled={have} onClick={() => dispatch({ type: 'addFromBook', catalogId: entry.id })}>
                  {have ? 'Added' : 'Add'}
                </button>
              </div>
            )
          })}
        </details>
      ))}

      {editing ? <SpellEditor spellId={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
    </div>
  )
}
