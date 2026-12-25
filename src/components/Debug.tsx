import { useState } from 'react'
import { MAX_LEVEL } from '../game/config'
import { hasSetAside, putBack, setAside } from '../game/storage'
import { useGame } from '../store'

/** For testing progression. The real save is set aside first, so it can always be put back. */
export function Debug() {
  const { state, dispatch } = useGame()
  const [testing, setTesting] = useState(hasSetAside)
  const [failed, setFailed] = useState(false)

  const levelUp = () => {
    const kept = setAside(state)
    setTesting(kept)
    setFailed(!kept)
    if (kept) dispatch({ type: 'debugLevelUp' })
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
      <p className="section-note block">
        {testing
          ? 'You are testing. Putting your save back undoes everything since the first debug level up, including spells you cast.'
          : 'Jumps to the next level. Your save is set aside first, so you can put it back.'}
      </p>
      <div className="danger-zone">
        <button className="btn small" disabled={state.level >= MAX_LEVEL} onClick={levelUp}>Level up</button>
        {testing ? <button className="btn small" onClick={restore}>Put my save back</button> : null}
      </div>
      {failed ? <p className="section-note block">That did not work, so nothing was changed.</p> : null}
    </section>
  )
}
