import type { CSSProperties } from 'react'
import { ABILITIES } from '../game/abilities'
import { booksLeft } from '../game/books'
import { levelInfo, rankFor, rankIndex } from '../game/config'
import { totals } from '../game/state'
import { useGame } from '../store'
import { Modal } from '../ui/Modal'
import { count } from '../ui/count'
import { BadgeFrame, knownFrame } from './LevelFrame'
import { ShareLevel } from './ShareWin'

const article = (word: string) => (/^[AEIOU]/.test(word) ? 'an' : 'a')

/** Rays standing around a point, each a thin flat triangle. */
function Rays({ rays, length }: { rays: number; length: number }) {
  return (
    <svg className="moment-rays" viewBox="-100 -100 200 200">
      {Array.from({ length: rays }, (_, i) => (
        <path key={i} d={`M0 0L-5 -${i % 2 ? length * 0.8 : length}L5 -${i % 2 ? length * 0.8 : length}Z`} transform={`rotate(${(i * 360) / rays})`} />
      ))}
    </svg>
  )
}

/** The old crest gives way to the new one. A new rank gets more of everything. */
function Moment({ from, to, newRank }: { from: number; to: number; newRank: boolean }) {
  const { state } = useGame()
  const frame = knownFrame(state.settings.frame)
  const sparks = newRank ? 24 : 12
  return (
    <div className="moment" aria-hidden="true">
      <Rays rays={newRank ? 24 : 12} length={newRank ? 98 : 78} />
      <span className="moment-ring" />
      {newRank ? <span className="moment-ring second" /> : null}
      {Array.from({ length: sparks }, (_, i) => (
        <i key={i} style={{ '--turn': `${(i * 360) / sparks + 7}deg`, '--far': `${i % 2 ? 6 : 8}rem` } as CSSProperties} />
      ))}
      <div className="moment-crest old"><BadgeFrame frame={frame} level={from} /><b>{from}</b></div>
      <div className="moment-crest"><BadgeFrame frame={frame} level={to} /><b>{to}</b></div>
    </div>
  )
}

/** What a level brings, once the player asks for it. It stays until they close it. */
export function LevelUpModal({ from, onClose }: { from: number; onClose: () => void }) {
  const { state } = useGame()
  const { level } = state
  const before = levelInfo(from)
  const now = levelInfo(level)
  const rank = rankFor(level)
  const newRank = rankIndex(level) > rankIndex(from)
  const since = state.levelLog.find((l) => l.level === from)?.date ?? state.enrolledOn
  const { spells, cantrips } = totals(state, since)
  const recap = [spells ? count(spells, 'spell') : '', cantrips ? count(cantrips, 'cantrip') : ''].filter(Boolean).join(', ')
  const gains = [
    now.slots > before.slots ? `Your magic runs deeper: ${now.slots} slots a day` : null,
    now.cantrips > before.cantrips ? `Room for ${now.cantrips} cantrips` : null,
    booksLeft(state) ? `${count(level - from, 'skill point')} to open ${level - from === 1 ? 'a new book' : 'new books'}` : null,
    ...ABILITIES.filter((a) => a.level > from && a.level <= level).map((a) => `New ability: ${a.name}. Turn it on in Character`),
  ].filter(Boolean)

  return (
    <Modal className="centered" label={newRank ? `Level ${level}. You are now ${article(rank)} ${rank}` : `Level ${level}`} onClose={onClose}>
      <div className={newRank ? 'levelup new-rank' : 'levelup'}>
        <Moment from={from} to={level} newRank={newRank} />
        <h2 className="levelup-title">{newRank ? `You are now ${article(rank)} ${rank}` : `Level ${level}`}</h2>
        <div className="levelup-gains">
          {gains.map((g) => (
            <div className="gain" key={g}>{g}</div>
          ))}
          {/* A level claimed the same day as the last has nothing of its own to look back on. */}
          {since < state.today && recap ? (
            <p className="section-note">
              Since level {from}: {recap}.
            </p>
          ) : null}
        </div>
        <button className="btn primary wide" onClick={onClose}>
          Continue
        </button>
        <ShareLevel level={level} />
      </div>
    </Modal>
  )
}
