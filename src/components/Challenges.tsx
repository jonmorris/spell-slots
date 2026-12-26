import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { CHALLENGES, challengeById, type Challenge } from '../game/challenges'
import { INTERESTS, interestById } from '../game/interests'
import { challengeName, challengeProgress } from '../game/longterm'
import type { InterestId } from '../game/types'
import { useGame } from '../store'
import { Select } from '../ui/Select'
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

/** Starting and leaving challenges. How far they have come is on Character. */
export function Challenges() {
  const { state, dispatch } = useGame()
  const running = state.challenges.filter((r) => !r.doneOn)
  const offered = CHALLENGES.filter((c) =>
    c.interest
      ? abilityOn(state, 'interest') && c.interest === state.interest && !running.some((r) => r.challengeId === c.id)
      : abilityOn(state, 'challenges'),
  )
  if (running.length === 0 && offered.length === 0) return null

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Challenges</h2>
      </div>
      {running.map((run) => {
        const name = challengeName(state, run)
        return (
          <div className="planned-row" key={run.id}>
            <b>{name}</b>
            <button className="btn ghost small" aria-label={`Leave ${name}`} onClick={() => dispatch({ type: 'leaveChallenge', id: run.id })}>
              Leave
            </button>
          </div>
        )
      })}
      {offered.map((c) => (
        <Offer key={c.id} challenge={c} />
      ))}
    </section>
  )
}

function Offer({ challenge }: { challenge: Challenge }) {
  const { state, dispatch } = useGame()
  const [choosing, setChoosing] = useState(false)
  const themed = challenge.interest !== undefined
  const taken = state.challenges.filter((r) => !r.doneOn && r.challengeId === challenge.id).map((r) => r.spellId)
  const start = (spellId?: string) => {
    dispatch({ type: 'startChallenge', challengeId: challenge.id, spellId })
    setChoosing(false)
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
          subtitle="Pick the spell it counts."
          spells={state.spells.filter((s) => !s.archived && !taken.includes(s.id))}
          picked={[]}
          onPick={start}
          onClose={() => setChoosing(false)}
        />
      ) : null}
    </div>
  )
}
