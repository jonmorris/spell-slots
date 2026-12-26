import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { addDays, formatDay } from '../game/date'
import { booksLeft, skillPoints } from '../game/books'
import { goalProgress } from '../game/longterm'
import { masteryReviews } from '../game/mastery'
import { canSwap, freeSlots, getDay, isOpen, isRitual, preparedLater, spellNote } from '../game/state'
import type { Item, Spell } from '../game/types'
import type { Place } from '../place'
import { useGame } from '../store'
import { CheckIcon, ShieldIcon } from '../ui/icons'
import { Campaigns } from './Campaigns'
import { CantripShelf } from './CantripShelf'
import { Challenges, ThemedSpells } from './Challenges'
import { Collections } from './Collections'
import { MasteryReviews } from './Mastery'
import { QuestShelf } from './QuestShelf'
import { SkillTree } from './SkillTree'
import { SpellEditor } from './SpellEditor'
import { SpellSheet } from './SpellSheet'
import { SubTabs } from './SubTabs'

type Shelf = Place['shelf']

const SHELVES: [Shelf, string][] = [
  ['spells', 'Spells'],
  ['cantrips', 'Cantrips'],
  ['quests', 'Quests'],
  ['tree', 'Skill tree'],
]

export function SpellbookView({ shelf, onShelf }: { shelf: Shelf; onShelf: (shelf: Shelf) => void }) {
  const { state, dispatch } = useGame()
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [opened, setOpened] = useState<string | null>(null)
  const [text, setText] = useState('')

  const today = getDay(state, state.today)
  const tomorrow = addDays(state.today, 1)
  const next = getDay(state, tomorrow)
  const free = freeSlots(state, state.today)
  // With everything today cast there is nothing to swap, and a rest day is left alone, so Prepare is for tomorrow.
  const forTomorrow = Boolean(today.rest) || (free === 0 && !canSwap(state, state.today))
  const why = today.rest ? 'Today is a rest day' : "Today's slots are used"
  const room = forTomorrow ? freeSlots(state, tomorrow) : free
  const slots = `${room} slot${room === 1 ? '' : 's'} free`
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
    const later = preparedLater(state, s.id)
    const note = [later ? `Prepared for ${formatDay(later, state.today)}` : '', progressOf(s), isRitual(s) ? 'Ritual' : '', spellNote(s, state.today), s.learned ? 'Cantrip' : '', s.archived ? 'Archived' : ''].filter(Boolean).join(' · ')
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
          <span className="on-today">{item.done ? (item.ward ? 'Held' : 'Cast') : 'Today'} <CheckIcon /></span>
        ) : holds(next.items, s) ? (
          <span className="on-today">Tomorrow <CheckIcon /></span>
        ) : !isOpen(s) ? null : (
          <button
            className="btn small"
            aria-label={`Prepare ${s.name} for ${forTomorrow ? 'tomorrow' : 'today'}`}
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

  return (
    <div className="view">
      <SubTabs section="Spellbook" pages={SHELVES.map(([id, label]) => [id, label, id === 'spells' ? masteryReviews(state).length : 0])} value={shelf} onChange={onShelf} />

      {shelf === 'spells' ? (
        <>
          <MasteryReviews />
          <p className="day-sub">
            Everything you might want to do.{' '}
            {forTomorrow && next.rest
              ? 'Tomorrow is a rest day, and you can still prepare something for it.'
              : forTomorrow
              ? room > 0
                ? `${why}, so tap Prepare to do one tomorrow. ${slots}.`
                : `${why} and tomorrow's slots are full, so preparing one means swapping.`
              : room > 0
                ? `Tap Prepare to do one today. ${slots}.`
                : "Today's slots are full, so preparing one means swapping."}
          </p>
          <button className="btn wide gap-top" onClick={() => setEditing('new')}>
            New spell or ward
          </button>
          {state.spells.length > 6 ? (
            <input className="pick-search gap-top" value={text} onChange={(e) => setText(e.target.value)} placeholder="Find a spell" aria-label="Find a spell" />
          ) : null}
          {state.spells.length === 0 ? (
            <p className="empty-note gap-top">Blank pages. Write a spell of your own, or add some from the Skill tree.</p>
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
      {abilityOn(state, 'interest') || abilityOn(state, 'challenges') ? <Challenges /> : null}
      {abilityOn(state, 'campaigns') ? <Campaigns /> : null}
      {abilityOn(state, 'combinations') ? <Collections list="combinations" /> : null}
      {abilityOn(state, 'books') ? <Collections list="books" onOpen={setOpened} /> : null}
        </>
      ) : null}

      {shelf === 'cantrips' ? <CantripShelf /> : null}

      {shelf === 'quests' ? <QuestShelf /> : null}

      {shelf === 'tree' ? (
        <>
          <p className="day-sub">
            Practice a spell to earn the next one.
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
      {editing ? <SpellEditor spellId={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
    </div>
  )
}
