import { useState, type ReactNode } from 'react'
import { CANTRIP_GROUPS, CANTRIPS } from '../game/catalog'
import { HIGHEST_LIMIT, PAID_CASTS } from '../game/config'
import { castLimit, cantripLimit, cantripsFit, getDay, knownCantrips, newId, ownCantrips, type OwnCantrip } from '../game/state'
import { useGame } from '../store'
import { CheckIcon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import { Room } from '../ui/Still'
import { ShareDays } from './ShareWin'
import { ShelfBook } from './ShelfBook'
import { TierPicker } from './TierPicker'

const TIMES = Array.from({ length: HIGHEST_LIMIT }, (_, i) => (i === 0 ? 'Once' : `${i + 1} times`))

/** Turns cantrips on and off. With no place left it asks which one comes off, in the sheet it returns. */
function useCantrips(onSettled?: () => void) {
  const { state, dispatch } = useGame()
  const [choosingFor, setChoosingFor] = useState<string | null>(null)
  const mine = ownCantrips(state)
  const limit = cantripLimit(state)
  const wanted = mine.find((c) => c.id === choosingFor)
  const known = knownCantrips(state).map((e) => e.cantripId)

  const turnOff = (id: string) => dispatch({ type: 'unenroll', cantripId: id, keep: true })
  const turnOn = (id: string) => {
    if (cantripsFit(state, [...known, id])) {
      dispatch({ type: 'enroll', cantripId: id })
      onSettled?.()
    } else setChoosingFor(id)
  }
  const add = (id: string) => {
    dispatch({ type: 'saveCantrip', cantripId: id, on: true })
    turnOn(id)
  }
  const settle = () => {
    setChoosingFor(null)
    onSettled?.()
  }

  const swap = wanted ? (
    <Sheet
      title={`Make room for ${wanted.name}`}
      subtitle={limit === 1 ? 'You have room for 1 cantrip on Focus. Tap yours to swap it.' : `You have room for ${limit} cantrips on Focus. Tap one to swap it out.`}
      onClose={settle}
    >
      {mine.filter((c) => c.on && cantripsFit(state, [...known.filter((id) => id !== c.id), wanted.id])).map((c) => (
        <button
          className="pick-row pick-new"
          key={c.id}
          onClick={() => {
            turnOff(c.id)
            dispatch({ type: 'enroll', cantripId: wanted.id })
            settle()
          }}
        >
          <span className="book-body">{c.name}</span>
        </button>
      ))}
      <button className="btn ghost wide gap-top" onClick={settle}>
        Keep the ones I have
      </button>
    </Sheet>
  ) : null

  return { turnOn, turnOff, add, swap, asking: wanted !== undefined }
}

const matches = (name: string, text: string) => name.toLowerCase().includes(text.trim().toLowerCase())

interface CantripListProps {
  title: string
  /** Only the ones with this in their name. */
  text: string
  /** Only these, for a collection. Everything the player has when left out. */
  ids?: string[]
  /** Added just now, and still shown under Add a cantrip. */
  waiting?: string[]
  /** Opens the editor of a spell that was learned as a cantrip. */
  onEditSpell: (spellId: string) => void
  children?: ReactNode
}

/** The player's cantrips, each with a switch. */
export function CantripList({ title, text, ids, waiting = [], onEditSpell, children }: CantripListProps) {
  const { state, dispatch } = useGame()
  const [openId, setOpenId] = useState<string | null>(null)
  const { turnOn, turnOff, swap } = useCantrips()
  const mine = ownCantrips(state)
  const shown = mine.filter((c) => (!ids || ids.includes(c.id)) && !waiting.includes(c.id) && matches(c.name, text))
  const opened = mine.find((c) => c.id === openId)

  return (
    <section className="section" data-tier="0">
      <div className="section-head">
        <h2 className="section-title">{title}</h2>
        <span className="section-note">{knownCantrips(state).length} of {cantripLimit(state)} on Focus</span>
      </div>
      {mine.length === waiting.length ? <p className="empty-note">Small magic for any day, no slot needed.</p> : null}
      {mine.length > waiting.length && shown.length === 0 ? <p className="section-note">None of yours match.</p> : null}
      {shown.map((c) => {
        const note = noteFor(c)
        // Switching one that was cast today adds a line about tomorrow, so it has room for that already.
        const cast = getDay(state, state.today).cantrips.some((r) => r.cantripId === c.id && r.done)
        return (
          <div className="book-row" key={c.id}>
            <button className="book-open" onClick={() => setOpenId(c.id)}>
              <span className="pick-name">{c.name}</span>
              {note || cast ? <span className="section-note"><Room of={cast ? [OFF_TOMORROW] : []}>{note}</Room></span> : null}
            </button>
            <button
              className="switch"
              role="switch"
              aria-checked={c.on}
              aria-label={`${c.name} on Focus`}
              onClick={() => (c.on ? turnOff(c.id) : turnOn(c.id))}
            />
          </div>
        )
      })}
      {children}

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
          <CantripActions cantrip={opened} onEditSpell={onEditSpell} onClose={() => setOpenId(null)} />
          <ShareDays id={opened.id} name={opened.name} />
        </Sheet>
      ) : null}
      {swap}
    </section>
  )
}

/** The starter cantrips left to add, by category. One in `added` stays, marked, until the list is next opened. */
export function MoreCantrips({ text, added }: { text: string; added: string[] }) {
  const { state } = useGame()
  const { add, swap } = useCantrips()
  const groups = CANTRIP_GROUPS.flatMap(({ name, cantrips }) => {
    const rest = cantrips.filter((c) => (!state.savedCantrips.includes(c.id) || added.includes(c.id)) && matches(c.name, text))
    return rest.length > 0 ? [{ name, rest }] : []
  })
  return (
    <>
      {groups.length > 0 ? (
        <section className="section" data-tier="0">
          <div className="section-head">
            <h2 className="section-title">Add a cantrip</h2>
          </div>
          {groups.map(({ name, rest }) => (
            <ShelfBook key={name} shelf="cantrips" title={name} note={`${rest.length} cantrip${rest.length === 1 ? '' : 's'}`}>
              {rest.map((c) => (
                <div className="entry" key={c.id}>
                  <span className="book-body">
                    <span className="book-name">{c.name}</span>
                    {c.finish ? <span className="section-note">{c.finish}</span> : null}
                  </span>
                  {added.includes(c.id) ? (
                    <span className="on-today">Added <CheckIcon /></span>
                  ) : (
                    <button className="btn small" aria-label={`Add ${c.name}`} onClick={() => add(c.id)}>
                      Add
                    </button>
                  )}
                </div>
              ))}
            </ShelfBook>
          ))}
        </section>
      ) : null}
      {swap}
    </>
  )
}

/** Writes a cantrip and turns it on. */
export function NewCantrip({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame()
  const { add, swap, asking } = useCantrips(onClose)
  if (asking) return swap
  return (
    <CantripEditor
      title="New cantrip"
      name=""
      limit={1}
      onClose={onClose}
      onSave={(name, limit) => {
        // One that is on the list already is added from there, so there are never two.
        const listed = CANTRIPS.find((c) => !state.savedCantrips.includes(c.id) && same(c.name, name))
        const id = listed?.id ?? newId()
        dispatch(listed ? { type: 'setCastLimit', cantripId: id, limit } : { type: 'writeCantrip', cantripId: id, name, limit })
        add(id)
      }}
    />
  )
}

const TAKEN = 'You already have a cantrip with that name.'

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
          <input id="cantrip-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Take your vitamins" enterKeyHint="done" />
        </div>
        {id ? null : <p className="section-note block">A cantrip takes a minute or two. Anything bigger works better as a spell.</p>}
        <p className="section-note block" role="status"><Room of={[TAKEN]}>{taken ? TAKEN : null}</Room></p>
        <TierPicker label="How many times a day, at most?" tiers={TIMES} value={limit} onChange={setLimit} />
        <p className="section-note block">You earn XP for the first {PAID_CASTS} each day.</p>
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

function CantripActions({ cantrip, onEditSpell, onClose }: { cantrip: OwnCantrip; onEditSpell: (spellId: string) => void; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const learned = state.spells.some((s) => s.id === cantrip.id)
  const offered = CANTRIPS.some((c) => c.id === cantrip.id)
  return (
    <>
      <TierPicker
        label="How many times a day, at most?"
        tiers={TIMES}
        value={castLimit(state, cantrip.id)}
        onChange={(limit) => dispatch({ type: 'setCastLimit', cantripId: cantrip.id, limit })}
      />
      <p className="section-note block">You earn XP for the first {PAID_CASTS} each day.</p>
      <p className="section-note block">
        {learned
          ? 'You learned this from a spell. If you turn it back, it needs a slot again.'
          : offered
            ? 'If you remove it, you can add it back any time.'
            : 'The app doesn’t suggest this one anymore, so if you remove it, you can’t add it back. What you’ve done stays in your history.'}
      </p>
      {learned ? (
        <button
          className="btn wide gap-top"
          onClick={() => {
            onClose()
            onEditSpell(cantrip.id)
          }}
        >
          Edit
        </button>
      ) : null}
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

const OFF_TOMORROW = 'Cast today, so it leaves Focus tomorrow'

const noteFor = (c: OwnCantrip) =>
  c.tomorrow === 'starts' ? 'Starts tomorrow' : c.tomorrow === 'stops' ? OFF_TOMORROW : c.finish
