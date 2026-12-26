import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { addDays } from '../game/date'
import { booksLeft, skillPoints } from '../game/market'
import { branchOf } from '../game/tree'
import { goalProgress } from '../game/longterm'
import { freeSlots, getDay, isOpen, isRitual, spellNote } from '../game/state'
import type { Item, Spell } from '../game/types'
import { useGame } from '../store'
import { CheckIcon, ShieldIcon } from '../ui/icons'
import { Campaigns } from './Campaigns'
import { CantripShelf } from './CantripShelf'
import { ThemedSpells } from './Challenges'
import { Collections } from './Collections'
import { SkillTree } from './SkillTree'
import { SpellEditor } from './SpellEditor'
import { SpellSheet } from './SpellSheet'

export type Shelf = 'spells' | 'cantrips' | 'tree'

const SHELVES: [Shelf, string][] = [
  ['spells', 'Spells'],
  ['cantrips', 'Cantrips'],
  ['tree', 'Tree'],
]

export function SpellbookView({ shelf, onShelf }: { shelf: Shelf; onShelf: (shelf: Shelf) => void }) {
  const { state, dispatch } = useGame()
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [opened, setOpened] = useState<string | null>(null)
  const [text, setText] = useState('')

  const today = getDay(state, state.today)
  const next = getDay(state, addDays(state.today, 1))
  const free = freeSlots(state, state.today)
  const points = skillPoints(state)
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
    const branch = s.ward ? { id: 'ward', name: 'Ward' } : branchOf(s.catalogId)
    return (
      <div className="book-row" key={s.id}>
        <button className="book-open" onClick={() => setOpened(s.id)}>
          <span className="pick-name">{s.name}</span>
          {branch || note ? (
            <span className="section-note" data-branch={branch?.id}>
              {branch ? <>{s.ward ? <ShieldIcon className="ward-mark" /> : <i className="branch-dot" aria-hidden="true" />}{branch.name}</> : null}
              {branch && note ? ' · ' : ''}{note}
            </span>
          ) : null}
        </button>
        {item ? (
          <span className="on-today">{item.done ? (item.ward ? 'Held' : 'Cast') : 'Today'} <CheckIcon /></span>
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
        {SHELVES.map(([id, label]) => (
          <button key={id} aria-pressed={shelf === id} onClick={() => onShelf(id)}>
            {label}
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
            New spell or ward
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

      {shelf === 'cantrips' ? <CantripShelf /> : null}

      {shelf === 'tree' ? (
        <>
          <p className="day-sub">Practice a spell to unlock the next one.</p>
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
      {editing ? <SpellEditor spellId={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
    </div>
  )
}
