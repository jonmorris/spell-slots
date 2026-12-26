import { useState, type FormEvent } from 'react'
import { currentSideQuest, suggestedSideQuest } from '../game/sidequests'
import { useGame } from '../store'
import { CheckIcon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import { Keep, Room } from '../ui/Still'

const OFFERED = 'Side quest, if you want one'
const TAKEN = 'Side quest'

/** One optional thing a day, suggested or the player's own. It is the last line under Quests. */
export function SideQuest() {
  const { state, dispatch } = useGame()
  const [writing, setWriting] = useState(false)
  const quest = currentSideQuest(state)
  const suggestion = suggestedSideQuest(state.today)

  const small = <small><Room of={[OFFERED, TAKEN]}>{quest ? TAKEN : OFFERED}</Room></small>

  return (
    <>
      {quest ? (
        <div className={quest.doneOn ? 'cantrip quest-line done' : 'cantrip quest-line'}>
          <button className="cantrip-main" aria-pressed={quest.doneOn !== null} onClick={() => dispatch({ type: 'toggleSideQuest' })}>
            <span className="cantrip-box">{quest.doneOn ? <CheckIcon /> : null}</span>
            <span className="quest-body">
              <span className="cantrip-name">{quest.name}</span>
              {small}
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
        <div className="cantrip quest-line">
          <span className="cantrip-box quest-suggested" />
          <span className="quest-body">
            <span className="cantrip-name">{suggestion}</span>
            {small}
          </span>
          <button className="btn small" aria-label={`Accept side quest: ${suggestion}`} onClick={() => dispatch({ type: 'takeSideQuest', name: suggestion })}>
            Accept
          </button>
        </div>
      )}
      <Keep>
        {quest ? null : (
          <button className="btn ghost small" onClick={() => setWriting(true)}>
            Write your own side quest
          </button>
        )}
      </Keep>
      {writing ? <WriteSheet onClose={() => setWriting(false)} /> : null}
    </>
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
