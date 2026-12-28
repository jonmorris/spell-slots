import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { CHALLENGES, challengeById, type Challenge } from '../game/challenges'
import { INTERESTS, interestById } from '../game/interests'
import { challengeName, challengeProgress } from '../game/longterm'
import type { GameState, InterestId } from '../game/types'
import { useGame } from '../store'
import { Select } from '../ui/Select'
import { Sheet } from '../ui/Sheet'
import { AddBook } from './ShelfBook'
import { SpellPicker } from './SpellPicker'

export function Specialization() {
  const { state, dispatch } = useGame()
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Specialization</h2>
      </div>
      <div className="field">
        <label htmlFor="interest">Your interest</label>
        <Select
          id="interest"
          value={state.interest ?? ''}
          onChange={(e) => dispatch({ type: 'setInterest', interest: (e.target.value || null) as InterestId | null })}
        >
          <option value="">None</option>
          {INTERESTS.map((i) => (
            <option key={i.id} value={i.id}>{i.name}</option>
          ))}
        </Select>
      </div>
    </section>
  )
}

/** The spells that come with the chosen interest, listed under the skill tree. */
export function ThemedSpells() {
  const { state } = useGame()
  const interest = interestById(state.interest)
  return interest ? <AddBook title={`${interest.name} specialization`} entries={interest.variations} /> : null
}

/** How far each challenge has come. They are started and left in the Spellbook. */
export function ChallengeProgress() {
  const { state } = useGame()
  const running = state.challenges.filter((r) => !r.doneOn)
  if (running.length === 0) return null

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Challenges</h2>
      </div>
      {running.map((run) => {
        const milestones = challengeById(run.challengeId)?.milestones ?? []
        const progress = challengeProgress(state, run)
        const name = challengeName(state, run)
        return (
          <div className="known" key={run.id}>
            <b>{name}</b>
            <progress max={milestones[milestones.length - 1]} value={progress} aria-label={name} />
            <p className="section-note">
              {progress} so far. Milestones: {milestones.map((m) => (progress >= m ? `${m} ✓` : m)).join(', ')}
            </p>
          </div>
        )
      })}
    </section>
  )
}

/** Where challenges are started and left, once an ability brings them. Turning it off hides them, and keeps them. */
export function Challenges() {
  const { state, dispatch } = useGame()
  const [starting, setStarting] = useState(false)
  if (!abilityOn(state, 'interest') && !abilityOn(state, 'challenges')) return null
  const running = state.challenges.filter((r) => !r.doneOn)
  const offered = challengesOffered(state).length > 0
  if (running.length === 0 && !offered) return null
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Challenges</h2>
      </div>
      {running.length === 0 ? <p className="section-note">Aim for a number of casts, at your own pace.</p> : null}
      {running.map((run) => (
        <div className="book-row" key={run.id}>
          <div className="book-open">
            <span className="pick-name">{challengeById(run.challengeId)?.name ?? 'Challenge'}</span>
            <span className="section-note">{state.spells.find((s) => s.id === run.spellId)?.name ?? 'At your own pace'}</span>
          </div>
          <button className="btn small" aria-label={`Leave ${challengeName(state, run)}`} onClick={() => dispatch({ type: 'leaveChallenge', id: run.id })}>
            Leave
          </button>
        </div>
      ))}
      {offered ? <button className="btn ghost small gap-top" aria-haspopup="dialog" onClick={() => setStarting(true)}>New challenge</button> : null}
      {starting ? <NewChallenge onClose={() => setStarting(false)} /> : null}
    </section>
  )
}

/** The challenges the player could take on now. */
function challengesOffered(state: GameState): Challenge[] {
  const running = state.challenges.filter((r) => !r.doneOn)
  return CHALLENGES.filter((c) =>
    c.interest
      ? abilityOn(state, 'interest') && c.interest === state.interest && !running.some((r) => r.challengeId === c.id)
      : abilityOn(state, 'challenges'),
  )
}

/** Chooses a challenge to start. */
function NewChallenge({ onClose }: { onClose: () => void }) {
  const { state } = useGame()
  return (
    <Sheet title="New challenge" subtitle="There is no deadline, and you can leave at any time." onClose={onClose}>
      {challengesOffered(state).map((c) => (
        <Offer key={c.id} challenge={c} onStart={onClose} />
      ))}
    </Sheet>
  )
}

function Offer({ challenge, onStart }: { challenge: Challenge; onStart: () => void }) {
  const { state, dispatch } = useGame()
  const [choosing, setChoosing] = useState(false)
  const themed = challenge.interest !== undefined
  const taken = state.challenges.filter((r) => !r.doneOn && r.challengeId === challenge.id).map((r) => r.spellId)
  const start = (spellId?: string) => {
    dispatch({ type: 'startChallenge', challengeId: challenge.id, spellId })
    onStart()
  }
  return (
    <div className="entry">
      <span className="book-body">
        <span className="book-name">{challenge.name}</span>
        <span className="section-note">{challenge.about}</span>
      </span>
      <button className="btn small" aria-label={`Start ${challenge.name}`} onClick={() => (themed ? start() : setChoosing(true))}>Start</button>
      {choosing ? (
        <SpellPicker
          title={challenge.name}
          subtitle="Pick a spell to do it with."
          spells={state.spells.filter((s) => !s.archived && !taken.includes(s.id))}
          picked={[]}
          onPick={start}
          onClose={() => setChoosing(false)}
        />
      ) : null}
    </div>
  )
}
