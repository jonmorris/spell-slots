import { useRef, useState } from 'react'
import { abilityOn } from '../game/abilities'
import { MAX_LEVEL, levelInfo, rankFor } from '../game/config'
import { formatDay } from '../game/date'
import { masteryReviews } from '../game/mastery'
import { capacity, getDay, initialState, planLimit, totals } from '../game/state'
import { eraseCopies, exportFile, importFile } from '../game/storage'
import type { Place } from '../place'
import { useGame } from '../store'
import { Switch } from '../ui/Switch'
import { canPlaySound, playFor } from '../ui/sound'
import { canVibrate, testVibration, vibrateFor } from '../ui/vibrate'
import { Select } from '../ui/Select'
import { AbilityOffer, AbilitySettings } from './Abilities'
import { Accomplishments, Retrospective } from './Accomplishments'
import { Debug } from './Debug'
import { Challenges, Specialization } from './Challenges'
import { FramePicker, LevelFrame, knownFrame } from './LevelFrame'
import { Mastery, MasteryReviews } from './Mastery'
import { ProgressGrid } from './ProgressGrid'
import { Records } from './Records'
import { SignatureSpell } from './SignatureSpell'
import { SubTabs } from './SubTabs'

type Page = Place['page']

/** Only what was done. Nothing here counts what wasn't. */
const done = ({ spells, cantrips, extras }: ReturnType<typeof totals>) =>
  [
    spells > 0 ? `${spells} spell${spells === 1 ? '' : 's'}` : '',
    cantrips > 0 ? `${cantrips} cantrip${cantrips === 1 ? '' : 's'}` : '',
    extras > 0 ? `${extras} other` : '',
  ].filter(Boolean).join(' · ')

export function CharacterView({ page, onPage }: { page: Page; onPage: (page: Page) => void }) {
  const { state, dispatch } = useGame()
  const fileInput = useRef<HTMLInputElement>(null)
  const [resetting, setResetting] = useState(false)
  const [importError, setImportError] = useState(false)
  const [vibrated, setVibrated] = useState<boolean | null>(null)

  const { level, xp } = state
  const frame = knownFrame(state.settings.frame)
  const today = getDay(state, state.today)
  const max = capacity(state)
  const mastery = abilityOn(state, 'mastery')
  const records = abilityOn(state, 'records')
  const reviews = masteryReviews(state).length
  const pending = today.items.filter((i) => !i.done)

  const onImport = async (file: File) => {
    try {
      dispatch({ type: 'replaceState', state: await importFile(file) })
      setImportError(false)
    } catch {
      setImportError(true)
    }
  }

  const erase = () => {
    eraseCopies()
    dispatch({ type: 'replaceState', state: initialState() })
  }

  return (
    <div className="view">
      <SubTabs
        section="Character"
        pages={[['profile', 'Profile'], ['progress', 'Progress', reviews], ['settings', 'Settings']]}
        value={page}
        onChange={onPage}
      />

      {page === 'progress' ? (
        <>
          {mastery ? <MasteryReviews /> : null}
          {abilityOn(state, 'interest') || abilityOn(state, 'challenges') ? <Challenges /> : null}
          <Accomplishments />

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">What you’ve done</h2>
              <span className="section-note">{done(totals(state))}</span>
            </div>
            <ProgressGrid />
          </section>

          {records ? <Records /> : mastery ? <Mastery /> : null}
          {abilityOn(state, 'archmage') ? <Retrospective /> : null}

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Level record</h2>
            </div>
            <dl className="facts">
              {[...state.levelLog].reverse().map((l) => (
                <div key={l.level}>
                  <dt>Level {l.level}</dt>
                  <dd>{formatDay(l.date, state.today)}</dd>
                </div>
              ))}
            </dl>
          </section>
        </>
      ) : null}

      {page === 'settings' ? (
        <>
          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Settings</h2>
            </div>
            {max > 1 ? (
              <div className="field">
                <label htmlFor="limit">Spells to prepare in a day</label>
                <Select
                  id="limit"
                  value={state.preferredLimit ?? ''}
                  onChange={(e) => dispatch({ type: 'setLimit', limit: e.target.value ? Number(e.target.value) : null })}
                >
                  <option value="">All {max}</option>
                  {Array.from({ length: max - 1 }, (_, i) => (
                    <option key={i} value={i + 1}>{i + 1}</option>
                  ))}
                </Select>
              </div>
            ) : null}
            {today.items.length > planLimit(state) && pending.length > 0 ? (
              <div>
                <p className="section-note block">You’ve prepared more than this for today. Remove any you want to drop.</p>
                {pending.map((i) => (
                  <div className="planned-row" key={i.id}>
                    <span>{i.name}</span>
                    <button className="btn ghost small" onClick={() => dispatch({ type: 'unprepare', date: state.today, itemId: i.id })}>
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
            <Switch
              label="Reduce motion"
              on={state.settings.reduceMotion}
              onChange={(value) => dispatch({ type: 'setReduceMotion', value })}
            />
            {canVibrate() ? (
              <Switch
                label="Vibration"
                note="A short buzz when you cast a spell or level up"
                on={state.settings.vibrate}
                onChange={(value) => {
                  dispatch({ type: 'setVibrate', value })
                  // Gives one, to show what it feels like. Sounds do the same below.
                  if (value) vibrateFor('cast')
                }}
              />
            ) : null}
            {canVibrate() && state.settings.vibrate ? (
              <div className="gap-top">
                <button className="btn small" onClick={() => setVibrated(testVibration())}>Test vibration</button>
                <p className="section-note block" role="status">
                  {vibrated === null
                    ? ''
                    : vibrated
                      ? 'You should feel a short buzz, then a long one. If you feel only the long one, turn on touch feedback in your phone’s settings. If you feel neither, turn on vibration there.'
                      : 'This browser blocked the vibration.'}
                </p>
              </div>
            ) : null}
            {canPlaySound() ? (
              <Switch
                label="Sounds"
                note="A soft sound when you cast a spell or level up, at your media volume"
                on={state.settings.sound}
                onChange={(value) => {
                  dispatch({ type: 'setSound', value })
                  if (value) playFor('cast')
                }}
              />
            ) : null}
            <Switch
              label="Hold to cast"
              note="Off, a tap casts a spell. Keyboards and screen readers never need to hold."
              on={state.settings.holdToCast}
              onChange={(value) => dispatch({ type: 'setHoldToCast', value })}
            />
          </section>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Your data</h2>
            </div>
            <p className="section-note block">
              Everything is saved on this device and nowhere else. To move it or keep a copy, export a backup.
            </p>
            <div className="danger-zone">
              <button className="btn small" onClick={() => exportFile(state)}>Export backup</button>
              <button className="btn small" onClick={() => fileInput.current?.click()}>Import backup</button>
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) void onImport(file)
                  e.target.value = ''
                }}
              />
              {resetting ? (
                <>
                  <button className="btn danger small" onClick={erase}>
                    Erase everything
                  </button>
                  <button className="btn ghost small" onClick={() => setResetting(false)}>Cancel</button>
                </>
              ) : (
                <button className="btn ghost small" onClick={() => setResetting(true)}>Start over</button>
              )}
            </div>
            {importError ? <p className="section-note block" role="alert">That file isn’t a Spell Slots backup, or it’s damaged. Choose another one.</p> : null}
          </section>

          <Debug />
        </>
      ) : null}

      {page === 'profile' ? (
        <>
          <div className="hero" data-frame={frame}>
            <LevelFrame frame={frame} level={level} />
            <div className="hero-level">{level}</div>
            <div className="hero-title">{rankFor(level)}</div>
            <div className="hero-xp">
              {xp.toLocaleString()} XP
              {level >= MAX_LEVEL ? ' · max level' : ` · ${levelInfo(level + 1).xp - xp} to level ${level + 1}`}
            </div>
            <div className="hero-xp">
              {max} slot{max === 1 ? '' : 's'} · {levelInfo(level).cantrips} cantrips
            </div>
          </div>

          <FramePicker frame={frame} onPick={(id) => dispatch({ type: 'setFrame', frame: id })} />

          <AbilityOffer />
          {abilityOn(state, 'signature') ? <SignatureSpell /> : null}

          {abilityOn(state, 'interest') ? <Specialization /> : null}
          <AbilitySettings />
        </>
      ) : null}
    </div>
  )
}
