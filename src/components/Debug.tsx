import { useState } from 'react'
import { LEVELS, MAX_LEVEL, levelForXp } from '../game/config'
import { formatLong } from '../game/date'
import type { Action } from '../game/state'
import { hasSetAside, putBack, setAside } from '../game/storage'
import { useGame } from '../store'
import { Select } from '../ui/Select'

/** For testing progression. The real save is set aside first, so it can always be put back. */
export function Debug() {
  const { state, dispatch } = useGame()
  const [testing, setTesting] = useState(hasSetAside)
  const [failed, setFailed] = useState(false)

  const change = (action: Action) => {
    const kept = setAside(state)
    setTesting(kept)
    setFailed(!kept)
    if (kept) dispatch(action)
  }

  const restore = () => {
    const saved = putBack()
    setFailed(!saved)
    if (!saved) return
    dispatch({ type: 'replaceState', state: saved })
    setTesting(false)
  }

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Debug</h2>
      </div>
      <div className="field">
        <label htmlFor="debug-level">Level</label>
        <Select id="debug-level" value={state.level} onChange={(e) => change({ type: 'debugSetLevel', level: Number(e.target.value) })}>
          {LEVELS.map(({ level }) => (
            <option key={level} value={level}>{level === MAX_LEVEL ? `${level} (max level)` : level}</option>
          ))}
        </Select>
      </div>
      <div className="danger-zone">
        <button className="btn small" disabled={levelForXp(state.xp) >= MAX_LEVEL} onClick={() => change({ type: 'debugLevelUp' })}>Fill the XP bar</button>
        <button className="btn small" onClick={() => change({ type: 'debugNextDay', now: Date.now() })}>Next day</button>
        <button className="btn small" onClick={() => change({ type: 'debugEarnTier' })}>Earn a harder spell</button>
        <button className="btn small" onClick={() => change({ type: 'debugIntro' })}>Start the intro quest</button>
        <button className="btn small" disabled={!testing} onClick={restore}>Put my save back</button>
      </div>
      <p className="section-note block">
        {testing
          ? 'You are testing. Putting your save back undoes everything since you started, including spells you cast.'
          : 'These are for testing. Your save is set aside first, so you can put it back.'}
      </p>
      {state.debugDays ? <p className="section-note block">The app thinks today is {formatLong(state.today)}.</p> : null}
      {failed ? <p className="section-note block" role="alert">That didn’t work, so nothing changed.</p> : null}
    </section>
  )
}

/**
 * On the real site, which has no debug buttons but once did. Anyone who was testing when they
 * went away still has their real save set aside, and this is the only way back to it.
 */
export function TestEnd() {
  const { dispatch } = useGame()
  const [testing, setTesting] = useState(hasSetAside)
  const [failed, setFailed] = useState(false)
  if (!testing) return null

  const restore = () => {
    const saved = putBack()
    setFailed(!saved)
    if (!saved) return
    dispatch({ type: 'replaceState', state: saved })
    setTesting(false)
  }

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Your save from before testing</h2>
      </div>
      <p className="section-note block">
        You used the debug buttons, which are gone now. Putting your save back undoes everything since you started testing, including spells you cast.
      </p>
      <div className="danger-zone">
        <button className="btn small" onClick={restore}>Put my save back</button>
      </div>
      {failed ? <p className="section-note block" role="alert">That didn’t work, so nothing changed.</p> : null}
    </section>
  )
}
