import { ABILITIES } from '../game/abilities'
import { levelInfo, rankFor } from '../game/config'
import { booksLeft } from '../game/market'
import { totals } from '../game/state'
import { useGame } from '../store'
import { Modal } from '../ui/Modal'

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export function LevelUpModal() {
  const { state, dispatch } = useGame()
  const { level, seenLevel } = state
  if (level <= seenLevel) return null

  const before = levelInfo(seenLevel)
  const now = levelInfo(level)
  const since = state.levelLog.find((l) => l.level === seenLevel)?.date ?? state.enrolledOn
  const recap = totals(state, since)
  const gains = [
    now.slots > before.slots ? `Your magic runs deeper: ${now.slots} slots a day` : null,
    now.cantrips > before.cantrips ? `Room for ${now.cantrips} cantrips` : null,
    booksLeft(state) ? `${count(level - seenLevel, 'skill point')} for your skill tree` : null,
    ...ABILITIES.filter((a) => a.level > seenLevel && a.level <= level).map((a) => `New ability: ${a.name}, on your Character screen`),
  ].filter(Boolean)
  const close = () => dispatch({ type: 'seeLevel' })

  return (
    <Modal className="centered" label={`Level ${level}`} onClose={close}>
      <div className="levelup">
        <div className="levelup-kicker">Level up</div>
        <div className="levelup-level">{level}</div>
        <div className="levelup-title">{rankFor(level)}</div>
        <div className="levelup-gains">
          {gains.map((g) => (
            <div className="gain" key={g}>{g}</div>
          ))}
          <p className="section-note">
            Since level {seenLevel}: {count(recap.spells, 'spell')}, {count(recap.cantrips, 'cantrip')}.
          </p>
        </div>
        <button className="btn primary wide" onClick={close}>
          Continue
        </button>
      </div>
    </Modal>
  )
}
