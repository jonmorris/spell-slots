import { useState, type FormEvent } from 'react'
import { currentSideQuest, suggestedSideQuest } from '../game/sidequests'
import { useGame } from '../store'
import { CheckIcon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'

/** One optional thing a day, suggested or the player's own. It uses no slot. */
export function SideQuest() {
  const { state, dispatch } = useGame()
  const [writing, setWriting] = useState(false)
  const quest = currentSideQuest(state)
  const suggestion = suggestedSideQuest(state.today)

  return (
    <section className="section" data-tier="0" aria-label="Side quest">
      <div className="section-head">
        <h2 className="section-title">Side quest</h2>
        {quest ? null : <span className="section-note">A small detour, no slot needed</span>}
      </div>
      {quest ? (
        <div className={quest.doneOn ? 'cantrip done' : 'cantrip'}>
          <button className="cantrip-main" aria-pressed={quest.doneOn !== null} onClick={() => dispatch({ type: 'toggleSideQuest' })}>
            <span className="cantrip-box">{quest.doneOn ? <CheckIcon /> : null}</span>
            <span className="cantrip-name">{quest.name}</span>
          </button>
          {quest.doneOn ? null : (
            <button className="btn ghost small" aria-label={`Drop quest: ${quest.name}`} onClick={() => dispatch({ type: 'dropSideQuest' })}>
              Drop quest
            </button>
          )}
        </div>
      ) : (
        <div className="card side-quest">
          <p>{suggestion}</p>
          <div className="card-actions">
            <button className="btn small" onClick={() => dispatch({ type: 'takeSideQuest', name: suggestion })}>
              Accept quest
            </button>
            <button className="btn ghost small" onClick={() => setWriting(true)}>
              Write my own
            </button>
          </div>
        </div>
      )}
      {writing ? <WriteSheet onClose={() => setWriting(false)} /> : null}
    </section>
  )
}

function WriteSheet({ onClose }: { onClose: () => void }) {
  const { dispatch } = useGame()
  const [name, setName] = useState('')
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    dispatch({ type: 'takeSideQuest', name })
    onClose()
  }
  return (
    <Sheet title="Your side quest" subtitle="Something you want to do once. It stays here until you do it or drop it." onClose={onClose}>
      <form onSubmit={add}>
        <div className="field">
          <label htmlFor="side-quest">What is it?</label>
          <input
            id="side-quest"
            type="text"
            autoComplete="off"
            value={name}
            placeholder="Return the package"
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <button className="btn primary wide gap-top" disabled={!name.trim()}>
          Add side quest
        </button>
      </form>
    </Sheet>
  )
}
