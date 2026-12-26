import { useState } from 'react'
import { MAX_LEVEL, levelInfo, rankFor } from '../game/config'
import { levelReady } from '../game/state'
import { useGame } from '../store'
import { BadgeFrame, knownFrame } from './LevelFrame'
import { LevelUpModal } from './LevelUpModal'
import { XpLog } from './XpLog'

export function TopBar({ logOpen, onLog }: { logOpen: boolean; onLog: (open: boolean) => void }) {
  const { state, dispatch } = useGame()
  // The level just left, while the new one is being shown.
  const [left, setLeft] = useState<number | null>(null)
  const { level, xp } = state
  const frame = knownFrame(state.settings.frame)
  const atMax = level >= MAX_LEVEL
  const ready = levelReady(state)
  const floor = levelInfo(level).xp
  const need = atMax ? 0 : levelInfo(level + 1).xp - floor
  const into = atMax ? 0 : Math.min(need, Math.max(0, xp - floor))
  const percent = atMax ? 100 : (into / need) * 100

  return (
    <header className="topbar">
      <div className="topbar-row">
        <div className="topbar-about">
          <div className="level-badge" data-frame={frame}>
            <BadgeFrame frame={frame} level={level} />
            <b><span className="sr-only">Level </span>{level}</b>
          </div>
          <div className="topbar-main">
            <div className="topbar-title">
              <span className="title-name">{rankFor(level)}</span>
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
            <div className="xp-text">
              {ready ? `Level ${level + 1} is ready` : atMax ? `${xp.toLocaleString()} XP. Max level` : `${into} / ${need} XP to level ${level + 1}`}
            </div>
          </div>
          <button className="xp-open" aria-label="XP log" onClick={() => onLog(true)} />
        </div>
        {ready ? (
          <button className="btn small level-ready" onClick={() => { setLeft(level); dispatch({ type: 'claimLevel' }) }}>
            Level up
          </button>
        ) : null}
      </div>
      {left !== null && level > left ? <LevelUpModal from={left} onClose={() => setLeft(null)} /> : null}
      {logOpen ? <XpLog onClose={() => onLog(false)} /> : null}
    </header>
  )
}
