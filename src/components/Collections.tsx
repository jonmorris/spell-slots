import { useState } from 'react'
import { cantripById } from '../game/catalog'
import { collectionMastery, type BookMastery } from '../game/longterm'
import { cantripInfo, knownCantrips, newId } from '../game/state'
import { abilityOn } from '../game/abilities'
import type { Collection, Member } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'

const WORDS = {
  combinations: { title: 'Combinations', add: 'New combination', edit: 'Edit combination', name: 'Morning routine' },
  books: { title: 'Your spellbooks', add: 'New spellbook', edit: 'Edit spellbook', name: 'Music' },
}

export function MasteredCount({ mastered, total }: BookMastery) {
  return total > 0 ? <p className="section-note block">{mastered} of {total} mastered</p> : null
}

interface CollectionsProps {
  list: 'combinations' | 'books'
  /** Opens one of the spells in it. */
  onOpen?: (spellId: string) => void
}

export function Collections({ list, onOpen }: CollectionsProps) {
  const { state } = useGame()
  const [editing, setEditing] = useState<Collection | null>(null)
  const words = WORDS[list]

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">{words.title}</h2>
      </div>
      {state[list].map((c) => (
        <details className="known" key={c.id}>
          <summary>
            <b>{c.name}</b>
          </summary>
          {list === 'books' && abilityOn(state, 'campaigns') ? <MasteredCount {...collectionMastery(state, c)} /> : null}
          {c.members.map((m) => {
            const spell = state.spells.find((s) => s.id === m.id)
            const name = spell?.name ?? cantripById(m.id)?.name
            if (!name) return null
            return spell && onOpen ? (
              <button className="book-entry" key={m.id} onClick={() => onOpen(m.id)}>{name}</button>
            ) : (
              <p className="block" key={m.id}>{name}</p>
            )
          })}
          <button className="btn ghost small" onClick={() => setEditing(c)}>Edit</button>
        </details>
      ))}
      <button className="btn small gap-top" onClick={() => setEditing({ id: newId(), name: '', members: [] })}>
        {words.add}
      </button>
      {editing ? <CollectionEditor list={list} collection={editing} onClose={() => setEditing(null)} /> : null}
    </section>
  )
}

function CollectionEditor({ list, collection, onClose }: { list: 'combinations' | 'books'; collection: Collection; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const [name, setName] = useState(collection.name)
  const [members, setMembers] = useState<Member[]>(collection.members)
  const saved = state[list].some((c) => c.id === collection.id)
  const words = WORDS[list]

  const choices = [
    ...state.spells.filter((s) => !s.archived).map((s) => ({ kind: 'spell' as const, id: s.id, name: s.name, cantrip: s.learned !== null })),
    // Only cantrips already known. Listing one here never adds it.
    ...knownCantrips(state)
      .filter((e) => cantripById(e.cantripId))
      .map((e) => ({ kind: 'cantrip' as const, id: e.cantripId, name: cantripInfo(state, e)?.name ?? '', cantrip: true })),
  ]
  const toggle = ({ kind, id }: Member) =>
    setMembers(members.some((m) => m.id === id) ? members.filter((m) => m.id !== id) : [...members, { kind, id }])

  return (
    <Sheet
      title={saved ? words.edit : words.add}
      subtitle={list === 'combinations' ? 'They go in the order you pick them.' : undefined}
      onClose={onClose}
      footer={
        <div className="sheet-actions">
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button
            className="btn primary grow"
            disabled={!name.trim() || members.length === 0}
            onClick={() => {
              dispatch({ type: 'saveCollection', list, collection: { id: collection.id, name, members } })
              onClose()
            }}
          >
            Save
          </button>
        </div>
      }
    >
      <div className="field">
        <label htmlFor="collection-name">Name</label>
        <input id="collection-name" type="text" value={name} placeholder={words.name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="checklist" role="group" aria-label="What goes in it">
        {choices.length === 0 ? <p className="empty-note">Add a spell first.</p> : null}
        {choices.map((c) => {
          const place = members.findIndex((m) => m.id === c.id)
          return (
            <label key={c.id}>
              <input type="checkbox" checked={place >= 0} onChange={() => toggle(c)} />
              <span className="book-body">{c.name}</span>
              <span className="section-note">
                {[c.cantrip ? 'cantrip' : null, list === 'combinations' && place >= 0 ? place + 1 : null].filter(Boolean).join(' · ')}
              </span>
            </label>
          )
        })}
      </div>
      {saved ? (
        <button
          className="btn ghost small"
          onClick={() => {
            dispatch({ type: 'deleteCollection', list, id: collection.id })
            onClose()
          }}
        >
          Delete, keeping what's in it
        </button>
      ) : null}
    </Sheet>
  )
}
