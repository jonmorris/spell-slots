import { useEffect, useRef, useState } from 'react'
import { abilityOn } from '../game/abilities'
import { MAX_LEVEL, levelInfo, rankFor } from '../game/config'
import { formatDay } from '../game/date'
import { unreadNews } from '../game/messages'
import { capacity, initialState, totals } from '../game/state'
import { eraseCopies, exportFile, importFile } from '../game/storage'
import { savesKept } from '../keepSaves'
import type { Place } from '../place'
import { PREVIEW } from '../preview'
import { CAN_REPORT } from '../report'
import { useGame } from '../store'
import { Room } from '../ui/Still'
import { Switch } from '../ui/Switch'
import { canPlaySound, playFor } from '../ui/sound'
import { canVibrate, testVibration, vibrateFor } from '../ui/vibrate'
import { Select } from '../ui/Select'
import { AbilityOffer, AbilitySettings } from './Abilities'
import { Accomplishments, Retrospective } from './Accomplishments'
import { Debug, TestEnd } from './Debug'
import { ChallengeProgress, Specialization } from './Challenges'
import { FramePicker, LevelFrame, knownFrame } from './LevelFrame'
import { Mastery } from './Mastery'
import { Messages } from './Messages'
import { ProgressGrid } from './ProgressGrid'
import { Records } from './Records'
import { Reminders } from './Reminders'
import { ReportSheet } from './ReportSheet'
import { SignatureSpell } from './SignatureSpell'
import { SubTabs } from './SubTabs'

type Page = Place['page']

const TEST_HELP = 'It gives a short buzz, then a long one. If you only feel the long one, turn on touch feedback in your phone’s settings. If you feel neither, turn on vibration there.'

const MAY_CLEAR = 'Some browsers erase your character if you’re away for a while.'
const WONT_CLEAR = 'This browser won’t erase your character on its own.'

/** Only what was done. Nothing here counts what wasn't. */
const done = ({ spells, cantrips, extras }: ReturnType<typeof totals>) =>
  [
    spells > 0 ? `${spells} spell${spells === 1 ? '' : 's'}` : '',
    cantrips > 0 ? `${cantrips} cantrip${cantrips === 1 ? '' : 's'}` : '',
    extras > 0 ? `${extras} extra${extras === 1 ? '' : 's'}` : '',
  ].filter(Boolean).join(' · ')

export function CharacterView({ page, onPage }: { page: Page; onPage: (page: Page) => void }) {
  const { state, dispatch } = useGame()
  const fileInput = useRef<HTMLInputElement>(null)
  const [resetting, setResetting] = useState(false)
  const [importError, setImportError] = useState(false)
  const [tested, setTested] = useState<'sent' | 'blocked' | null>(null)

  const [kept, setKept] = useState(false)
  const [reporting, setReporting] = useState(false)
  useEffect(() => { void savesKept().then(setKept) }, [])

  const { level, xp } = state
  const frame = knownFrame(state.settings.frame)
  const max = capacity(state)
  const mastery = abilityOn(state, 'mastery')
  const records = abilityOn(state, 'records')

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
        pages={[['profile', 'Profile'], ['progress', 'Progress'], ['messages', 'Messages', unreadNews(state).length > 0 ? 'New message' : undefined], ['settings', 'Settings']]}
        value={page}
        onChange={onPage}
      />

      {page === 'progress' ? (
        <>
          {abilityOn(state, 'interest') || abilityOn(state, 'challenges') ? <ChallengeProgress /> : null}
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
              <h2 className="section-title">Levels reached</h2>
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

      {page === 'messages' ? <Messages /> : null}

      {page === 'settings' ? (
        <>
          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Settings</h2>
            </div>
            {max > 1 ? (
              <div className="field">
                <label htmlFor="limit">Slots to use each day</label>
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
            {canVibrate() ? (
              <div className="gap-top">
                <button className="btn small" disabled={!state.settings.vibrate} onClick={() => setTested(testVibration() ? 'sent' : 'blocked')}>Test vibration</button>
                <p className="section-note block" role="status">
                  <Room of={[TEST_HELP]}>{tested === 'blocked' ? 'This browser blocked the vibration.' : TEST_HELP}</Room>
                  {tested === 'sent' ? <span className="sr-only">Vibration sent.</span> : null}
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
              note="When this is off, a tap casts a spell. You never need to hold with a keyboard or screen reader."
              on={state.settings.holdToCast}
              onChange={(value) => dispatch({ type: 'setHoldToCast', value })}
            />
          </section>

          <Reminders />

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Your data</h2>
            </div>
            <p className="section-note block">
              Your character is saved in this browser, on this device, and nowhere else. Clearing the browser’s data erases it.
              To keep a copy, or move to another device, export a backup. A server sends any
              reminders you turn on. It knows when, but never what they say or what your spells are.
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
            <p className="section-note block"><Room of={[MAY_CLEAR, WONT_CLEAR]}>{kept ? WONT_CLEAR : MAY_CLEAR}</Room></p>
            {importError ? <p className="section-note block" role="alert">That file isn’t a Spell Slots backup, or it’s damaged. Choose another one.</p> : null}
            <a className="page-link" href={`${import.meta.env.BASE_URL}privacy`}>Privacy</a>
          </section>

          {CAN_REPORT ? (
            <section className="section">
              <div className="section-head">
                <h2 className="section-title">Something not working?</h2>
              </div>
              <div className="danger-zone">
                <button className="btn small" onClick={() => setReporting(true)}>Report a problem</button>
              </div>
              {reporting ? <ReportSheet onClose={() => setReporting(false)} /> : null}
            </section>
          ) : null}

          {PREVIEW ? <Debug /> : <TestEnd />}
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
