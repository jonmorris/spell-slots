import { useRef, useState } from 'react'
import { abilityOn } from '../game/abilities'
import { MAX_LEVEL, levelInfo, rankFor } from '../game/config'
import { formatDay } from '../game/date'
import { capacity, getDay, initialState, planLimit, summary, totals, type Rate } from '../game/state'
import { exportFile, importFile } from '../game/storage'
import type { PlanWhen } from '../game/types'
import { useGame } from '../store'
import { Switch } from '../ui/Switch'
import { AbilityOffer, AbilitySettings } from './Abilities'
import { Accomplishments, Retrospective } from './Accomplishments'
import { Debug } from './Debug'
import { Specialization } from './Challenges'
import { SignatureSpell } from './SignatureSpell'

const rate = (r: Rate) => (r.total === 0 ? 'No scheduled activity' : `${r.done}/${r.total}`)

export function CharacterView() {
  const { state, dispatch } = useGame()
  const fileInput = useRef<HTMLInputElement>(null)
  const [settings, setSettings] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [importError, setImportError] = useState(false)

  const { level, xp } = state
  const today = getDay(state, state.today)
  const all = totals(state)
  const max = capacity(state)
  const pending = today.items.filter((i) => !i.done)
  const completed = Object.values(state.days)
    .filter((d) => [d.items, d.cantrips].some((list) => list.some((x) => x.done)) || d.extras.length > 0)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 14)

  const onImport = async (file: File) => {
    try {
      dispatch({ type: 'replaceState', state: await importFile(file) })
      setImportError(false)
    } catch {
      setImportError(true)
    }
  }

  return (
    <div className="view">
      <div className="segments" role="group" aria-label="Character">
        <button aria-pressed={!settings} onClick={() => setSettings(false)}>Character</button>
        <button aria-pressed={settings} onClick={() => setSettings(true)}>Settings</button>
      </div>

      {settings ? (
        <>
          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Settings</h2>
            </div>
            <div className="field">
              <label htmlFor="plan-when">When you like to plan</label>
              <select id="plan-when" value={state.planWhen} onChange={(e) => dispatch({ type: 'setPlanWhen', planWhen: e.target.value as PlanWhen })}>
                <option value="evening">The evening before</option>
                <option value="morning">In the morning</option>
                <option value="any">Whenever</option>
              </select>
            </div>
            {max > 1 ? (
              <div className="field">
                <label htmlFor="limit">Spells to plan in a day</label>
                <select
                  id="limit"
                  value={state.preferredLimit ?? ''}
                  onChange={(e) => dispatch({ type: 'setLimit', limit: e.target.value ? Number(e.target.value) : null })}
                >
                  <option value="">All {max}</option>
                  {Array.from({ length: max - 1 }, (_, i) => (
                    <option key={i} value={i + 1}>{i + 1}</option>
                  ))}
                </select>
              </div>
            ) : null}
            {today.items.length > planLimit(state) && pending.length > 0 ? (
              <div>
                <p className="section-note block">Over your limit today. Remove any you want to drop.</p>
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
          </section>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Your data</h2>
            </div>
            <p className="section-note block">
              Everything lives on this device only. Nothing is uploaded anywhere, so a backup is the only way to move it.
            </p>
            <div className="danger-zone">
              <button className="btn small" onClick={() => exportFile(state)}>Export backup</button>
              <button className="btn small" onClick={() => fileInput.current?.click()}>Import backup</button>
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) void onImport(file)
                  e.target.value = ''
                }}
              />
              {resetting ? (
                <>
                  <button className="btn danger small" onClick={() => dispatch({ type: 'replaceState', state: initialState() })}>
                    Erase everything
                  </button>
                  <button className="btn ghost small" onClick={() => setResetting(false)}>Cancel</button>
                </>
              ) : (
                <button className="btn ghost small" onClick={() => setResetting(true)}>Start over</button>
              )}
            </div>
            {importError ? <p className="section-note block">That file could not be read as a Spell Slots backup.</p> : null}
          </section>

          <Debug />
        </>
      ) : (
        <>
          <div className="hero">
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

          <AbilityOffer />
          {abilityOn(state, 'signature') ? <SignatureSpell /> : null}

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">History</h2>
            </div>
            <dl className="facts">
              <div>
                <dt>Today</dt>
                <dd>
                  {today.items.filter((i) => i.done).length}/{today.items.length} spells ·{' '}
                  {today.cantrips.filter((c) => c.done).length}/{today.cantrips.length} cantrips
                </dd>
              </div>
              {[7, 30].map((days) => {
                const s = summary(state, days)
                return (
                  <div key={days}>
                    <dt>Last {days} days</dt>
                    <dd>
                      Spells: {rate(s.spells)}
                      <br />
                      Routines to yesterday: {rate(s.routines)}
                    </dd>
                  </div>
                )
              })}
              <div>
                <dt>Lifetime</dt>
                <dd>
                  {all.spells} spell{all.spells === 1 ? '' : 's'} · {all.cantrips} cantrip{all.cantrips === 1 ? '' : 's'} · {all.extras} other
                </dd>
              </div>
            </dl>
            {completed.map((day) => (
              <details className="log" key={day.date}>
                <summary>{formatDay(day.date, state.today)}</summary>
                <ul>
                  {day.items.filter((i) => i.done).map((i) => (
                    <li key={i.id}>{[i.name, i.target].filter(Boolean).join(' · ')}</li>
                  ))}
                  {day.cantrips.filter((c) => c.done).map((c) => (
                    <li key={c.cantripId}>{c.name}</li>
                  ))}
                  {day.extras.map((x) => (
                    <li key={x.id}>{x.name}</li>
                  ))}
                </ul>
              </details>
            ))}
          </section>

          {abilityOn(state, 'interest') ? <Specialization /> : null}
          <Accomplishments />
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

          <AbilitySettings />
        </>
      )}
    </div>
  )
}
