import { useState } from 'react'
import { BOOKS } from '../game/catalog'
import { HIGHEST_LIMIT, PAID_CASTS } from '../game/config'
import { castLimit, cantripLimit, knownCantrips, ownCantrips, type OwnCantrip } from '../game/state'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { ShareDays } from './ShareWin'
import { ShelfBook } from './ShelfBook'
import { TierPicker } from './TierPicker'

const TIMES = Array.from({ length: HIGHEST_LIMIT }, (_, i) => (i === 0 ? 'Once' : `${i + 1} times`))

/** The player's cantrips, each with a switch, and the books to add more from. */
export function CantripShelf() {
  const { state, dispatch } = useGame()
  const [openId, setOpenId] = useState<string | null>(null)
  const [choosingFor, setChoosingFor] = useState<string | null>(null)
  const mine = ownCantrips(state)
  const limit = cantripLimit(state)
  const on = knownCantrips(state).length
  const opened = mine.find((c) => c.id === openId)
  const wanted = mine.find((c) => c.id === choosingFor)

  const turnOff = (id: string) => dispatch({ type: 'unenroll', cantripId: id, keep: true })
  const turnOn = (id: string) => {
    if (on < limit) dispatch({ type: 'enroll', cantripId: id })
    else setChoosingFor(id)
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
        {BOOKS.map((book) => {
          const left = book.cantrips.filter((c) => !state.savedCantrips.includes(c.id))
          return left.length === 0 ? null : (
            <ShelfBook key={book.id} shelf="cantrips" title={book.name} note={`${left.length} cantrip${left.length === 1 ? '' : 's'}`}>
              {left.map((c) => (
                <div className="entry" key={c.id}>
                  <span className="book-body">
                    <span className="book-name">{c.name}</span>
                    {c.finish ? <span className="section-note">{c.finish}</span> : null}
                  </span>
                  <button
                    className="btn small"
                    aria-label={`Add ${c.name}`}
                    onClick={() => {
                      dispatch({ type: 'saveCantrip', cantripId: c.id, on: true })
                      turnOn(c.id)
                    }}
                  >
                    Add
                  </button>
                </div>
              ))}
            </ShelfBook>
          )
        })}
      </section>

      {opened ? (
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
          {mine.filter((c) => c.on).map((c) => (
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
