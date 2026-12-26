import { useState } from 'react'
import type { BookMastery } from '../game/longterm'
import { cantripInfo, findCantrip, knownCantrips } from '../game/state'
import type { Collection, Member } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { PickList } from './PickList'

const WORDS = {
  combinations: { add: 'New combination', edit: 'Edit combination', name: 'Morning routine' },
  books: { add: 'New collection', edit: 'Edit collection', name: 'Music' },
}

export function MasteredCount({ mastered, total }: BookMastery) {
  return total > 0 ? <p className="section-note block">{mastered} of {total} mastered</p> : null
}

/** Makes or changes a combination or one of the player's collections. */
export function CollectionEditor({ list, collection, onClose }: { list: 'combinations' | 'books'; collection: Collection; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const [name, setName] = useState(collection.name)
  const [members, setMembers] = useState<Member[]>(collection.members)
  const saved = state[list].some((c) => c.id === collection.id)
  const words = WORDS[list]

  const choices = [
    ...state.spells.filter((s) => !s.archived).map((s) => ({ kind: 'spell' as const, id: s.id, name: s.name, cantrip: s.learned !== null })),
    // Only cantrips already known. Listing one here never adds it.
    ...knownCantrips(state)
      .filter((e) => findCantrip(state, e.cantripId))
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
      <div className="gap-top">
        <PickList
          label="Find a spell or cantrip"
          groups={[
            {
              rows: choices.map((c) => {
                const place = members.findIndex((m) => m.id === c.id)
                return {
                  id: c.id,
                  name: c.name,
                  note: [c.cantrip ? 'Cantrip' : null, list === 'combinations' && place >= 0 ? `Number ${place + 1}` : null].filter(Boolean).join(' · '),
                  on: place >= 0,
                  onPick: () => toggle(c),
                }
              }),
            },
          ]}
        />
      </div>
      {saved ? (
        <button
          className="btn ghost small"
          onClick={() => {
            dispatch({ type: 'deleteCollection', list, id: collection.id })
            onClose()
          }}
        >
          Delete, but keep what’s in it
        </button>
      ) : null}
    </Sheet>
  )
}
