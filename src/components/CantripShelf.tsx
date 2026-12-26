import { useState } from 'react'
import { CANTRIP_GROUPS, CANTRIPS } from '../game/catalog'
import { HIGHEST_LIMIT, PAID_CASTS } from '../game/config'
import { castLimit, cantripLimit, cantripsFit, knownCantrips, newId, ownCantrips, type OwnCantrip } from '../game/state'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { ShareDays } from './ShareWin'
import { ShelfBook } from './ShelfBook'
import { TierPicker } from './TierPicker'

const TIMES = Array.from({ length: HIGHEST_LIMIT }, (_, i) => (i === 0 ? 'Once' : `${i + 1} times`))

/** The player's cantrips, each with a switch, the starter ones left to add by category, and a way to write more. */
export function CantripShelf() {
  const { state, dispatch } = useGame()
  const [openId, setOpenId] = useState<string | null>(null)
  const [choosingFor, setChoosingFor] = useState<string | null>(null)
  const [writing, setWriting] = useState(false)
  const mine = ownCantrips(state)
  const left = CANTRIPS.filter((c) => !state.savedCantrips.includes(c.id))
  const limit = cantripLimit(state)
  const on = knownCantrips(state).length
  const opened = mine.find((c) => c.id === openId)
  const wanted = mine.find((c) => c.id === choosingFor)

  const turnOff = (id: string) => dispatch({ type: 'unenroll', cantripId: id, keep: true })
  const turnOn = (id: string) => {
    if (cantripsFit(state, [...knownCantrips(state).map((e) => e.cantripId), id])) dispatch({ type: 'enroll', cantripId: id })
    else setChoosingFor(id)
  }
  const add = (id: string) => {
    dispatch({ type: 'saveCantrip', cantripId: id, on: true })
    turnOn(id)
  }

  return (
    <>
      <p className="day-sub">Small magic for every day. Turn one on and it’s on Today, no slot needed.</p>
      <section className="section" data-tier="0">
        <div className="section-head">
          <h2 className="section-title">Your cantrips</h2>
          <span className="section-note">{on} of {limit} on Today</span>
        </div>
        {mine.length === 0 ? <p className="empty-note">None yet. Add some below.</p> : null}
        {mine.map((c) => {
          const note = noteFor(c)
          return (
            <div className="book-row" key={c.id}>
              <button className="book-open" onClick={() => setOpenId(c.id)}>
                <span className="pick-name">{c.name}</span>
                {note ? <span className="section-note">{note}</span> : null}
              </button>
              <button
                className="switch"
                role="switch"
                aria-checked={c.on}
                aria-label={`${c.name} on Today`}
                onClick={() => (c.on ? turnOff(c.id) : turnOn(c.id))}
              />
            </div>
          )
        })}
      </section>

      <section className="section" data-tier="0">
        <div className="section-head">
          <h2 className="section-title">Add a cantrip</h2>
        </div>
        <button className="btn wide" onClick={() => setWriting(true)}>
          Add your own
        </button>
        {CANTRIP_GROUPS.map(({ name, cantrips }) => {
          const rest = cantrips.filter((c) => left.includes(c))
          return rest.length === 0 ? null : (
            <ShelfBook key={name} shelf="cantrips" title={name} note={`${rest.length} cantrip${rest.length === 1 ? '' : 's'}`}>
              {rest.map((c) => (
                <div className="entry" key={c.id}>
                  <span className="book-body">
                    <span className="book-name">{c.name}</span>
                    {c.finish ? <span className="section-note">{c.finish}</span> : null}
                  </span>
                  <button className="btn small" aria-label={`Add ${c.name}`} onClick={() => add(c.id)}>
                    Add
                  </button>
                </div>
              ))}
            </ShelfBook>
          )
        })}
      </section>

      {writing ? (
        <CantripEditor
          title="New cantrip"
          name=""
          limit={1}
          onClose={() => setWriting(false)}
          onSave={(name, limit) => {
            // One that is on the list already is added from there, so there are never two.
            const listed = left.find((c) => same(c.name, name))
            const id = listed?.id ?? newId()
            dispatch(listed ? { type: 'setCastLimit', cantripId: id, limit } : { type: 'writeCantrip', cantripId: id, name, limit })
            add(id)
            setWriting(false)
          }}
        />
      ) : null}

      {opened?.written ? (
        <CantripEditor
          title="Edit cantrip"
          id={opened.id}
          name={opened.name}
          limit={castLimit(state, opened.id)}
          onClose={() => setOpenId(null)}
          onSave={(name, limit) => {
            dispatch({ type: 'writeCantrip', cantripId: opened.id, name, limit })
            setOpenId(null)
          }}
          onDelete={() => {
            dispatch({ type: 'saveCantrip', cantripId: opened.id, on: false })
            setOpenId(null)
          }}
        />
      ) : opened ? (
        <Sheet title={opened.name} subtitle={noteFor(opened) || undefined} onClose={() => setOpenId(null)}>
          <CantripActions cantrip={opened} onClose={() => setOpenId(null)} />
          <ShareDays id={opened.id} name={opened.name} />
        </Sheet>
      ) : null}

      {wanted ? (
        <Sheet
          title="Which one comes off?"
          subtitle={`You can have ${limit} on at once, so ${wanted.name} needs to replace one.`}
          onClose={() => setChoosingFor(null)}
        >
          {mine.filter((c) => c.on && cantripsFit(state, [...knownCantrips(state).map((e) => e.cantripId).filter((id) => id !== c.id), wanted.id])).map((c) => (
            <button
              className="pick-row pick-new"
              key={c.id}
              onClick={() => {
                turnOff(c.id)
                dispatch({ type: 'enroll', cantripId: wanted.id })
                setChoosingFor(null)
              }}
            >
              <span className="book-body">{c.name}</span>
            </button>
          ))}
          <button className="btn ghost wide gap-top" onClick={() => setChoosingFor(null)}>
            Leave it off
          </button>
        </Sheet>
      ) : null}
    </>
  )
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

interface CantripEditorProps {
  title: string
  /** Left out for a new one. */
  id?: string
  name: string
  limit: number
  onClose: () => void
  onSave: (name: string, limit: number) => void
  onDelete?: () => void
}

/** Writes a cantrip or changes one the player wrote. */
function CantripEditor({ title, id, onClose, onSave, onDelete, ...before }: CantripEditorProps) {
  const { state } = useGame()
  const [name, setName] = useState(before.name)
  const [limit, setLimit] = useState(before.limit)
  const taken = ownCantrips(state).some((c) => c.id !== id && same(c.name, name))
  const blocked = !name.trim() || taken

  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        <div className="sheet-actions">
          <button className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary grow" type="submit" form="cantrip-form" disabled={blocked}>
            Save
          </button>
        </div>
      }
    >
      <form
        id="cantrip-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!blocked) onSave(name.trim(), limit)
        }}
      >
        <div className="field">
          <label htmlFor="cantrip-name">Name</label>
          <input id="cantrip-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Practice one song" enterKeyHint="done" />
        </div>
        <p className="section-note block" role="status">{taken ? 'You already have a cantrip with that name.' : ''}</p>
        <TierPicker label="Most you can cast it in a day" tiers={TIMES} value={limit} onChange={setLimit} />
        <p className="section-note block">The first {PAID_CASTS} each day give XP.</p>
      </form>
      {id ? <ShareDays id={id} name={before.name} /> : null}
      {onDelete ? (
        <div className="danger-zone">
          <button className="btn ghost small" onClick={onDelete}>
            Delete cantrip
          </button>
          <p className="section-note block">What you’ve done stays in your history.</p>
        </div>
      ) : null}
    </Sheet>
  )
}

function CantripActions({ cantrip, onClose }: { cantrip: OwnCantrip; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const learned = state.spells.some((s) => s.id === cantrip.id)
  return (
    <>
      <TierPicker
        label="Most you can cast it in a day"
        tiers={TIMES}
        value={castLimit(state, cantrip.id)}
        onChange={(limit) => dispatch({ type: 'setCastLimit', cantripId: cantrip.id, limit })}
      />
      <p className="section-note block">The first {PAID_CASTS} each day give XP.</p>
      <p className="section-note block">
        {learned ? 'You learned this from a spell. As a spell, it needs a slot again.' : 'You can add it again any time.'}
      </p>
      <button
        className="btn wide gap-top"
        onClick={() => {
          dispatch(learned ? { type: 'unenroll', cantripId: cantrip.id } : { type: 'saveCantrip', cantripId: cantrip.id, on: false })
          onClose()
        }}
      >
        {learned ? 'Turn back into a spell' : 'Remove from your cantrips'}
      </button>
    </>
  )
}

const noteFor = (c: OwnCantrip) =>
  c.tomorrow === 'starts' ? 'Starts tomorrow' : c.tomorrow === 'stops' ? "Done today, so it's off from tomorrow" : c.finish
