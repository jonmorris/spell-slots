import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { CHALLENGES, challengeById, type Challenge } from '../game/challenges'
import { INTERESTS, interestById } from '../game/interests'
import { challengeName, challengeProgress } from '../game/longterm'
import type { InterestId } from '../game/types'
import { useGame } from '../store'

export function Specialization() {
  const { state, dispatch } = useGame()
  const interest = interestById(state.interest)
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Specialization</h2>
      </div>
      <div className="field">
        <label htmlFor="interest">Your interest</label>
        <select
          id="interest"
          value={state.interest ?? ''}
          onChange={(e) => dispatch({ type: 'setInterest', interest: (e.target.value || null) as InterestId | null })}
        >
          <option value="">None</option>
          {INTERESTS.map((i) => (
            <option key={i.id} value={i.id}>{i.name}</option>
          ))}
        </select>
      </div>
      {interest?.variations.map((entry) => {
        const have = state.spells.some((s) => s.catalogId === entry.id && !s.archived)
        return (
          <div className="entry" key={entry.id}>
            <span className="book-body">
              <span className="book-name">{entry.name}</span>
              <span className="section-note">{entry.finish} · {entry.cadence}</span>
            </span>
            <button className="btn small" disabled={have} onClick={() => dispatch({ type: 'addFromBook', catalogId: entry.id })}>
              {have ? 'Added' : 'Add'}
            </button>
          </div>
        )
      })}
    </section>
  )
}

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
        const milestones = challengeById(run.challengeId)?.milestones ?? []
        const progress = challengeProgress(state, run)
        const name = challengeName(state, run)
        return (
          <div className="known" key={run.id}>
            <div className="planned-row">
              <b>{name}</b>
              <button className="btn ghost small" aria-label={`Leave ${name}`} onClick={() => dispatch({ type: 'leaveChallenge', id: run.id })}>
                Leave
              </button>
            </div>
            <progress max={milestones[milestones.length - 1]} value={progress} aria-label={name} />
            <p className="section-note">
              {progress} so far. Milestones: {milestones.map((m) => (progress >= m ? `${m} ✓` : m)).join(', ')}
            </p>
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
  const [spellId, setSpellId] = useState('')
  const themed = challenge.interest !== undefined
  const taken = state.challenges.filter((r) => !r.doneOn && r.challengeId === challenge.id).map((r) => r.spellId)
  const start = () => {
    dispatch({ type: 'startChallenge', challengeId: challenge.id, spellId: themed ? undefined : spellId })
    setSpellId('')
  }
  return (
    <div className="entry">
      <span className="book-body">
        <span className="book-name">{challenge.name}</span>
        <span className="section-note">{challenge.about}</span>
        {themed ? null : (
          <select className="cue" aria-label={`Spell for ${challenge.name}`} value={spellId} onChange={(e) => setSpellId(e.target.value)}>
            <option value="">Choose a spell</option>
            {state.spells.filter((s) => !s.archived && !s.doneOn && !taken.includes(s.id)).map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        )}
      </span>
      <button className="btn small" disabled={!themed && !spellId} onClick={start}>Start</button>
    </div>
  )
}
