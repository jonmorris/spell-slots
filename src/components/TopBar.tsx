import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { MAX_LEVEL, levelInfo, rankFor } from '../game/config'
import { levelReady } from '../game/state'
import { useGame } from '../store'
import { BadgeFrame, knownFrame } from './LevelFrame'
import { LevelUpModal } from './LevelUpModal'
import { XpLog } from './XpLog'

/** How long the bar's own small celebration lasts. The animations in styles.css end by then. */
const FILLING = 1800

/** True for a moment after the XP bar fills. A pop-up would cover it, so it waits for that to close. */
function useFilling(): boolean {
  const { filled } = useGame()
  const [filling, setFilling] = useState(false)
  const seen = useRef(filled)
  useEffect(() => {
    if (filled === seen.current) return
    let timer = 0
    const start = () => {
      if (document.querySelector('dialog[open]')) {
        timer = window.setTimeout(start, 150)
        return
      }
      seen.current = filled
      setFilling(true)
      timer = window.setTimeout(() => setFilling(false), FILLING)
    }
    start()
    return () => {
      window.clearTimeout(timer)
      setFilling(false)
    }
  }, [filled])
  return filling
}

export function TopBar({ logOpen, onLog }: { logOpen: boolean; onLog: (open: boolean) => void }) {
  const { state, dispatch } = useGame()
  // The level just left, while the new one is being shown.
  const [left, setLeft] = useState<number | null>(null)
  const { level, xp } = state
  const frame = knownFrame(state.settings.frame)
  const atMax = level >= MAX_LEVEL
  const ready = levelReady(state)
  const filling = useFilling() && ready
  const floor = levelInfo(level).xp
  const need = atMax ? 0 : levelInfo(level + 1).xp - floor
  const into = atMax ? 0 : Math.min(need, Math.max(0, xp - floor))
  const percent = atMax ? 100 : (into / need) * 100

  return (
    <header className="topbar">
      <div className={`topbar-row${ready ? ' ready' : ''}${filling ? ' filling' : ''}`}>
        {/* Behind everything in the row, so the full bar keeps its place and its length. */}
        {ready ? (
          <button className="level-ready" aria-label="Level up" onClick={() => { setLeft(level); dispatch({ type: 'claimLevel' }) }} />
        ) : null}
        <div className="level-badge" data-frame={frame}>
          <BadgeFrame frame={frame} level={level} />
          <b><span className="sr-only">Level </span>{level}</b>
        </div>
        <div className="topbar-main">
          <div className="topbar-title">
            <span className="title-name">{rankFor(level)}</span>
            {ready ? <span className="level-label" aria-hidden="true">Level up</span> : null}
          </div>
          <div
            className="xp-meter"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(percent)}
            aria-label="Progress to the next level"
          >
            <div className="xp-fill" style={{ transform: `scaleX(${percent / 100})` }} />
          </div>
          {filling ? (
            <div className="xp-sparks" aria-hidden="true">
              {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--step': i } as CSSProperties} />)}
            </div>
          ) : null}
          <div className="xp-text">
            {/* The amount stays in the room it had, so at large text the bar is as tall as before. */}
            <span className={ready ? 'unseen' : undefined}>
              {atMax ? `${xp.toLocaleString()} XP. Max level` : `${into} / ${need} XP to level ${level + 1}`}
            </span>
            {ready ? <span className="xp-ready">You reached level {level + 1}</span> : null}
          </div>
        </div>
        {/* Over the whole row, or in its corner while the row is the Level up button. */}
        <button className="xp-open" key={ready ? 'corner' : 'row'} aria-label="XP log" onClick={() => onLog(true)}>
          {ready ? 'XP log' : null}
        </button>
      </div>
      {left !== null && level > left ? <LevelUpModal from={left} onClose={() => setLeft(null)} /> : null}
      {logOpen ? <XpLog onClose={() => onLog(false)} /> : null}
    </header>
  )
}
