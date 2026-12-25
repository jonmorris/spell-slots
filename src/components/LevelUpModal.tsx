import { ABILITIES } from '../game/abilities'
import { SUGGEST_LEVEL, levelInfo, rankFor } from '../game/config'
import { totals } from '../game/state'
import { useGame } from '../store'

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
    now.slots > before.slots ? `${now.slots} slots` : null,
    now.cantrips > before.cantrips ? `${now.cantrips} cantrips` : null,
    seenLevel < SUGGEST_LEVEL && level >= SUGGEST_LEVEL ? 'Reading and walking targets can now be suggested' : null,
    ...ABILITIES.filter((a) => a.level > seenLevel && a.level <= level).map((a) => `${a.name}, offered on your Character screen`),
  ].filter(Boolean)
  const close = () => dispatch({ type: 'seeLevel' })

  return (
    <div className="scrim centered">
      <div className="levelup" role="dialog" aria-modal="true" aria-label={`Level ${level}`}>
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
        <button className="btn primary wide" onClick={close} autoFocus>
          Continue
        </button>
      </div>
    </div>
  )
}
