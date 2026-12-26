import { useEffect, useState } from 'react'
import { Checklist } from './Checklist'
import { stepOf } from '../game/campaigns'
import { timerElapsed } from '../game/state'
import type { Item } from '../game/types'
import { useGame } from '../store'
import { useBack } from '../ui/useBack'

const pad = (n: number) => String(n).padStart(2, '0')

function clock(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  const hours = Math.floor(seconds / 3600)
  const rest = `${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`
  return hours > 0 ? `${hours}:${rest}` : rest
}

export function ConcentrationView({ item, onBack, onCast }: { item: Item; onBack: () => void; onCast: () => void }) {
  const { state, dispatch } = useGame()
  const timer = state.concentration?.timer ?? null
  const running = timer !== null && timer.runningSince !== null
  const step = stepOf(state, item)
  useBack(onBack)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    setNow(Date.now())
    if (!running) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [running])

  return (
    <div className="view focus">
      <button className="btn ghost small" onClick={onBack}>
        Back to Today
      </button>
      <h1 className="focus-name">{item.name}</h1>
      <p className="day-sub">{[item.target, item.cue].filter(Boolean).join(' · ')}</p>

      {step?.how ? <p>{step.how}</p> : null}
      {step?.smaller ? <p className="section-note">Smaller version: {step.smaller}</p> : null}

      <Checklist item={item} date={state.today} />

      {/* There before it is started, so the button stays under the finger that starts it. */}
      <div className={timer ? 'focus-clock' : 'focus-clock is-off'} role="timer" aria-label="Time concentrating">
        {clock(timer ? timerElapsed(state, now) : 0)}
      </div>
      <button
        className="btn"
        onClick={() => dispatch({ type: running ? 'pauseTimer' : 'runTimer', now: Date.now() })}
      >
        {running ? 'Pause timer' : timer ? 'Resume timer' : 'Start a timer'}
      </button>

      <button className="btn primary wide" onClick={onCast}>
        Cast
      </button>
      <button className="btn ghost small" onClick={() => dispatch({ type: 'stopConcentrating' })}>
        Stop concentrating
      </button>
    </div>
  )
}
