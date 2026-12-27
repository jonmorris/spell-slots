import { useState, type FormEvent } from 'react'
import { currentSideQuest, suggestedSideQuest } from '../game/sidequests'
import { useGame } from '../store'
import { CheckIcon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'

/** One optional thing a day, suggested or the player's own. It is the last thing under Quests. Only one taken on has a box. */
export function SideQuest({ onAccept }: { onAccept: (name: string) => void }) {
  const { state, dispatch } = useGame()
  const [writing, setWriting] = useState(false)
  const quest = currentSideQuest(state)
  const suggestion = suggestedSideQuest(state.today)

  return (
    <>
      {quest ? (
        <div key="taken" className={quest.doneOn ? 'cantrip quest-line done' : 'cantrip quest-line'}>
          <button className="cantrip-main" aria-pressed={quest.doneOn !== null} onClick={() => dispatch({ type: 'toggleSideQuest' })}>
            <span className="cantrip-box">{quest.doneOn ? <CheckIcon /> : null}</span>
            <span className="quest-body">
              <span className="cantrip-name">{quest.name}</span>
              <small>Side quest</small>
            </span>
          </button>
          <button
            className={quest.doneOn ? 'btn ghost small unseen' : 'btn ghost small'}
            aria-label={`Drop side quest: ${quest.name}`}
            onClick={() => dispatch({ type: 'dropSideQuest' })}
          >
            Drop
          </button>
        </div>
      ) : (
        <div key="offer" className="quest-offer" role="group" aria-label="Side quest on offer">
          <small>Side quest on offer</small>
          <h3>{suggestion}</h3>
          <div className="card-actions">
            <button className="btn small" aria-label={`Accept quest: ${suggestion}`} onClick={() => onAccept(suggestion)}>Accept quest</button>
            <button className="btn ghost small" onClick={() => setWriting(true)}>Write your own</button>
          </div>
        </div>
      )}
      {writing ? <WriteSheet onAccept={onAccept} onClose={() => setWriting(false)} /> : null}
    </>
  )
}

function WriteSheet({ onAccept, onClose }: { onAccept: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState('')
  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    onAccept(name)
    onClose()
  }
  return (
    <Sheet title="Your side quest" subtitle="Something you want to do once. It stays on Focus until you do it or drop it." onClose={onClose}>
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
