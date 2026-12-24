import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  CLASSES,
  CUSTOM_ICONS,
  CUSTOM_THEMES,
  DEFAULT_CUSTOM,
  MAX_STARTER_CANTRIPS,
  NAME_LIMIT,
  STARTER_ABILITY_SLOTS,
  classLook,
  habitsFor,
  isLocked,
  randomName,
  rollBuild,
  starterSpell,
  type Character,
  type ClassId,
  type CustomClass,
  type StarterSpell,
} from '../game/creation'
import { importFile } from '../game/storage'
import { hasPremium } from '../premium'
import { useGame } from '../store'
import { useTheme } from '../theme'

const STEPS = ['intro', 'name', 'class', 'bedtime', 'cantrips', 'abilities', 'sheet'] as const

const DAY_ENDS: { hour: number; label: string; quip: string }[] = [
  { hour: 0, label: 'Midnight', quip: 'Suspiciously well adjusted.' },
  { hour: 2, label: '2am', quip: 'A respectable amount of chaos.' },
  { hour: 4, label: '4am', quip: 'We will not ask questions.' },
]

export function CharacterCreation() {
  const { state, dispatch } = useGame()
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [classId, setClassId] = useState<ClassId | null>(null)
  const [custom, setCustom] = useState<CustomClass>(DEFAULT_CUSTOM)
  const premium = hasPremium()
  const [dayStartHour, setDayStartHour] = useState(state.settings.dayStartHour)
  const [cantrips, setCantrips] = useState<StarterSpell[]>([])
  const [abilities, setAbilities] = useState<StarterSpell[]>([])
  const [importError, setImportError] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  // Move focus with the page, so screen readers hear each new step.
  useEffect(() => {
    heading.current?.focus()
    window.scrollTo(0, 0)
  }, [step])

  const current = STEPS[step]
  const character: Character | null = classId
    ? {
        name: name.trim(),
        classId,
        ...(classId === 'custom'
          ? { custom: { ...custom, title: custom.title.trim() } }
          : {}),
      }
    : null
  const look = character ? classLook(character) : undefined
  // Picking a class, even a locked one, shows its colours at once.
  useTheme(look?.theme)
  const locked = classId ? isLocked(classId, premium) : false
  const classReady =
    classId !== null && !locked && (classId !== 'custom' || custom.title.trim().length > 0)
  const next = () => setStep(step + 1)
  const back = () => setStep(step - 1)

  const roll = () => {
    const build = rollBuild(Math.random, premium)
    setName(build.name)
    setClassId(build.classId)
    setCantrips(build.cantrips.map(starterSpell))
    setAbilities(build.abilities.map(starterSpell))
    setStep(STEPS.indexOf('sheet'))
  }

  const finish = () => {
    if (!character || locked) return
    dispatch({
      type: 'createCharacter',
      character,
      spells: [...abilities, ...cantrips],
      dayStartHour,
      now: Date.now(),
    })
  }

  const onImport = async (file: File) => {
    try {
      dispatch({ type: 'replaceState', state: await importFile(file) })
    } catch {
      setImportError(true)
    }
  }

  const title = (text: string) => (
    <h1 className="creation-title" ref={heading} tabIndex={-1}>
      {text}
    </h1>
  )

  const nav = (ready: boolean, label = 'Onward') => (
    <div className="creation-nav">
      <button className="btn ghost" onClick={back}>
        Back
      </button>
      <button className="btn primary" onClick={next} disabled={!ready}>
        {label}
      </button>
    </div>
  )

  let body: ReactNode
  if (current === 'intro') {
    body = (
      <>
        <div className="creation-emblem" aria-hidden="true">🧙</div>
        {title('Oh good. Another hero.')}
        <p className="creation-sub">
          You want better habits. We want you to pretend they are magic. Everybody wins, especially
          your houseplants.
        </p>
        <div className="creation-stack">
          <button className="btn primary wide" onClick={next}>
            Create my character
          </button>
          <button className="btn wide" onClick={roll}>
            Roll one for me, I am busy
          </button>
          <button className="btn ghost wide" onClick={() => dispatch({ type: 'skipSetup' })}>
            Skip. I am a very serious person
          </button>
          <button className="btn ghost small" onClick={() => fileInput.current?.click()}>
            Import a backup
          </button>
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
          {importError ? (
            <p className="creation-error">That file could not be read as a Spell Slots backup.</p>
          ) : null}
        </div>
      </>
    )
  } else if (current === 'name') {
    body = (
      <>
        {title('What do they call you?')}
        <p className="creation-sub">Your real name is allowed. It is just less fun.</p>
        <div className="field">
          <label htmlFor="character-name">Character name</label>
          <input
            id="character-name"
            type="text"
            value={name}
            maxLength={NAME_LIMIT}
            placeholder="Crouton the Unbothered"
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <button className="btn small creation-aside" onClick={() => setName(randomName())}>
          🎲 Name me
        </button>
        {nav(name.trim().length > 0)}
      </>
    )
  } else if (current === 'class') {
    body = (
      <>
        {title('Choose your class')}
        <p className="creation-sub">No wrong answers. Several concerning ones.</p>
        <div className="choice-list">
          {CLASSES.map((c) => (
            <Choice
              key={c.id}
              icon={c.icon}
              name={c.name}
              detail={c.pitch}
              selected={classId === c.id}
              premium={c.premium}
              locked={isLocked(c.id, premium)}
              onClick={() => setClassId(c.id)}
            />
          ))}
          <Choice
            icon="🛠️"
            name="Custom"
            detail="Invent a class. Name it, crest it, colour it."
            selected={classId === 'custom'}
            premium
            locked={isLocked('custom', premium)}
            onClick={() => setClassId('custom')}
          />
        </div>
        {classId === 'custom' ? <CustomFields value={custom} onChange={setCustom} /> : null}
        {locked ? (
          <p className="creation-sub" role="status">
            Enjoy the colours. This class is premium, and premium is not on sale yet.
          </p>
        ) : null}
        {nav(classReady)}
      </>
    )
  } else if (current === 'bedtime') {
    body = (
      <>
        {title('When does your day actually end?')}
        <p className="creation-sub">
          Not when it should. Anything you do before then counts for the day before.
        </p>
        <div className="choice-list">
          {DAY_ENDS.map((end) => (
            <Choice
              key={end.hour}
              name={end.label}
              detail={end.quip}
              selected={dayStartHour === end.hour}
              onClick={() => setDayStartHour(end.hour)}
            />
          ))}
        </div>
        {nav(true)}
      </>
    )
  } else if (current === 'cantrips' && classId) {
    body = (
      <>
        {title('Pick your cantrips')}
        <p className="creation-sub">
          Tiny habits. Free forever. Take up to {MAX_STARTER_CANTRIPS}, not all of them, you
          overachiever.
        </p>
        <HabitPicker
          key="cantrips"
          classId={classId}
          tier={0}
          limit={MAX_STARTER_CANTRIPS}
          chosen={cantrips}
          onChange={setCantrips}
        />
        {nav(true, cantrips.length === 0 ? 'No cantrips, thanks' : 'Onward')}
      </>
    )
  } else if (current === 'abilities' && classId) {
    body = (
      <>
        {title('Now the real magic')}
        <p className="creation-sub">
          These cost a spell slot, about 20 minutes of actual effort. At level 1 you get{' '}
          {STARTER_ABILITY_SLOTS}. Yes, only {STARTER_ABILITY_SLOTS}. That is the whole trick.
        </p>
        <HabitPicker
          key="abilities"
          classId={classId}
          tier={1}
          limit={STARTER_ABILITY_SLOTS}
          chosen={abilities}
          onChange={setAbilities}
        />
        {nav(abilities.length > 0, 'See my character')}
      </>
    )
  } else if (look) {
    body = (
      <>
        <div className="creation-emblem" aria-hidden="true">{look.icon}</div>
        {title(name.trim())}
        <p className="creation-sub">Level 1 {look.name}</p>
        <dl className="sheet-stats">
          {look.stats.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <SpellList label="Abilities" spells={abilities} />
        <SpellList label="Cantrips" spells={cantrips} />
        <p className="creation-sub">These come back every morning. Change them any time.</p>
        <div className="creation-stack">
          <button className="btn primary wide" onClick={finish}>
            Begin the adventure
          </button>
          <button className="btn ghost wide" onClick={() => setStep(1)}>
            Let me fiddle with it
          </button>
        </div>
      </>
    )
  }

  return (
    <div className="app">
      <main className="view creation">
        {step > 0 && current !== 'sheet' ? (
          <p className="creation-step">
            Step {step} of {STEPS.length - 2}
          </p>
        ) : null}
        {body}
      </main>
    </div>
  )
}

function Choice({
  icon,
  name,
  detail,
  selected,
  disabled,
  premium,
  locked,
  onClick,
}: {
  icon?: string
  name: string
  detail: string
  selected: boolean
  disabled?: boolean
  premium?: boolean
  locked?: boolean
  onClick: () => void
}) {
  return (
    <button className={locked ? 'choice locked' : 'choice'} aria-pressed={selected} disabled={disabled} onClick={onClick}>
      {icon ? (
        <span className="choice-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="choice-body">
        <b>{name}</b>
        <span>{detail}</span>
      </span>
      {premium ? <span className="tag">{locked ? '🔒 Premium' : 'Premium'}</span> : null}
    </button>
  )
}

function CustomFields({
  value,
  onChange,
}: {
  value: CustomClass
  onChange: (value: CustomClass) => void
}) {
  return (
    <>
      <div className="field">
        <label htmlFor="class-title">Class name</label>
        <input
          id="class-title"
          type="text"
          value={value.title}
          maxLength={NAME_LIMIT}
          placeholder="Spreadsheet Sorcerer"
          onChange={(e) => onChange({ ...value, title: e.target.value })}
        />
      </div>
      <div className="field swatches" role="group" aria-label="Crest">
        {CUSTOM_ICONS.map((icon) => (
          <button
            key={icon}
            className="swatch"
            aria-pressed={value.icon === icon}
            onClick={() => onChange({ ...value, icon })}
          >
            {icon}
          </button>
        ))}
      </div>
      <div className="field swatches" role="group" aria-label="Colours">
        {CUSTOM_THEMES.map((theme, i) => (
          <button
            key={theme.brand}
            className="swatch"
            aria-label={`Colour scheme ${i + 1}`}
            aria-pressed={value.theme.brand === theme.brand}
            style={{ background: `linear-gradient(135deg, ${theme.brand}, ${theme.brand2})` }}
            onClick={() => onChange({ ...value, theme })}
          />
        ))}
      </div>
    </>
  )
}

function HabitPicker({
  classId,
  tier,
  limit,
  chosen,
  onChange,
}: {
  classId: ClassId
  tier: 0 | 1
  limit: number
  chosen: StarterSpell[]
  onChange: (spells: StarterSpell[]) => void
}) {
  const [own, setOwn] = useState('')
  const full = chosen.length >= limit
  const catalogue = habitsFor(classId, tier)
  const custom = chosen.filter((s) => !catalogue.some((h) => h.spell === s.name))

  const toggle = (spell: StarterSpell) => {
    if (chosen.some((s) => s.name === spell.name)) {
      onChange(chosen.filter((s) => s.name !== spell.name))
    } else if (!full) {
      onChange([...chosen, spell])
    }
  }

  const addOwn = (e: React.FormEvent) => {
    e.preventDefault()
    const text = own.trim()
    if (!text || full || chosen.some((s) => s.name === text)) return
    onChange([...chosen, { name: text, notes: '', tier }])
    setOwn('')
  }

  return (
    <>
      <p className="creation-count" aria-live="polite">
        {chosen.length} of {limit} chosen
      </p>
      <form className="inline-add" onSubmit={addOwn}>
        <input
          value={own}
          onChange={(e) => setOwn(e.target.value)}
          placeholder="Invent your own…"
          aria-label="Invent your own habit"
          enterKeyHint="done"
          disabled={full}
        />
        <button className="btn small" type="submit" disabled={full || !own.trim()}>
          Add
        </button>
      </form>
      <div className="choice-list">
        {custom.map((s) => (
          <Choice key={s.name} name={s.name} detail="Your own invention" selected onClick={() => toggle(s)} />
        ))}
        {catalogue.map((h) => {
          const selected = chosen.some((s) => s.name === h.spell)
          return (
            <Choice
              key={h.id}
              name={h.spell}
              detail={h.favoured.includes(classId) ? `${h.habit} · suits your class` : h.habit}
              selected={selected}
              disabled={full && !selected}
              onClick={() => toggle(starterSpell(h))}
            />
          )
        })}
      </div>
    </>
  )
}

function SpellList({ label, spells }: { label: string; spells: StarterSpell[] }) {
  if (spells.length === 0) return null
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">{label}</h2>
      </div>
      <ul className="creation-spells">
        {spells.map((s) => (
          <li key={s.name}>
            <b>{s.name}</b>
            {s.notes ? <span>{s.notes}</span> : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
