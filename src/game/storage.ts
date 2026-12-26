import { hasProgress, isWhole } from './backup'
import { cantripById, CANTRIPS, RETIRED_CANTRIPS } from './catalog'
import { CONFIG_VERSION, levelInfo } from './config'
import { addDays, dayKey } from './date'
import { emptyDay, findCantrip, initialState, knownCantrips, lateXp, makeSpell, newId, reachXp, rollOver, xpEarned } from './state'
import { milestonesPassed } from './milestones'
import { matchTier } from './tiers'
import { matchWards } from './tree'
import type { Day, Enrollment, GameState, Spell } from './types'

export const STORAGE_KEY = 'spell-slots/v2'
/** The first version's save. It is read once and never changed. */
export const OLD_KEY = 'spell-slots/v1'

/** The real save, set aside while levels and days are being tested. */
export const DEBUG_KEY = 'spell-slots/before-debug'

/** A save that could not be read, kept so it can still be rescued. */
export const UNREADABLE_KEY = 'spell-slots/unreadable'

/* The shape the first version wrote. Everything is optional: it is untrusted. */
interface OldPrepared { id?: string; spellId?: string; name?: string; tier?: number; done?: boolean; doneAt?: number | null }
interface OldDay { date: string; prepared?: OldPrepared[] }
interface OldSave {
  xpBanked?: number
  today: OldDay & { xpEarned?: number }
  history?: OldDay[]
  spells: { id?: string; name?: string; notes?: string; tier?: number; ritual?: boolean; archived?: boolean; createdAt?: number; timesCast?: number; lastCastOn?: string | null }[]
  settings?: { reduceMotion?: boolean }
}

/** Total XP for each level under the first balance, which paid 10 XP once a day. */
const FIRST_BALANCE = [
  0, 10, 50, 120, 210, 300, 420, 600, 900, 1200, 1500, 1800, 2100, 2400, 2700, 3000, 3650, 4200, 4800, 5400,
]

/** The day the current balance began. A save that doesn't say when it moved can't have before this. */
const BALANCE_BEGAN = '2026-12-25'

/**
 * Moves an earlier save to the current XP totals. It keeps the level and how far
 * into it the player was. Today is paid under the new rules, so undoing any of it
 * can't cost a level reached before.
 */
function rebalance(state: GameState): GameState {
  if (state.balance === CONFIG_VERSION) return state
  const floor = FIRST_BALANCE[state.level - 1]
  const next = FIRST_BALANCE[state.level]
  const base = levelInfo(state.level).xp
  const into = Math.max(0, state.xp - floor)
  const gap = levelInfo(state.level + 1).xp - base
  const xp = next === undefined ? base + into : base + Math.min(gap - 1, Math.floor((into / (next - floor)) * gap))
  return reachXp({ ...state, balance: CONFIG_VERSION, xpFrom: state.today }, xp + xpEarned(state, state.today))
}

/**
 * Tops the XP up to the level a save already has, for when the totals have gone up. What
 * today gave, and yesterday's wards marked today, is added on top, so undoing it can't cost the level.
 */
function keepLevel(state: GameState): GameState {
  const least = levelInfo(state.level).xp
  return state.xp >= least ? state : { ...state, xp: least + xpEarned(state, state.today) + lateXp(state, addDays(state.today, -1)) }
}

const oldLevel = (xp: number) => {
  let level = 1
  while (level < 20 && xp >= 75 * level * level + 75 * level) level++
  return level
}

export function looksLikeSave(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false
  const data = raw as { spells?: unknown; today?: unknown; days?: unknown; version?: unknown }
  if (!Array.isArray(data.spells)) return false
  if (data.version === 2) return typeof data.today === 'string' && typeof data.days === 'object'
  return typeof (data.today as OldDay | undefined)?.date === 'string'
}

/** Carries a first-version save over without losing tasks, history or level. */
export function migrate(old: OldSave, now = Date.now()): GameState {
  const state = initialState(now)
  const today = old.today.date
  const oldDays = [...(old.history ?? []), old.today].filter((d) => typeof d?.date === 'string')
  const cantripFor = (name = '') =>
    [...CANTRIPS, ...RETIRED_CANTRIPS].find((c) => c.name.toLowerCase() === name.trim().toLowerCase())

  const daysCast = oldDays.filter((d) => d.prepared?.some((p) => p.done && p.tier !== 0)).length
  const earned = oldLevel((old.xpBanked ?? 0) + (old.today.xpEarned ?? 0))
  const xp = Math.max(daysCast * 10, FIRST_BALANCE[earned - 1])
  const level = FIRST_BALANCE.filter((total) => xp >= total).length

  // Old free-typed cantrips become spells; ones in the catalog stay cantrips.
  const kept = old.spells
    .filter((s) => s.tier === 0 && !s.archived)
    .map((s) => cantripFor(s.name))
    .filter((c) => c !== undefined)
    .slice(0, levelInfo(level).cantrips)
  const keptIds = new Set(kept.map((c) => c.id))
  const isKept = (name?: string) => keptIds.has(cantripFor(name)?.id ?? '')

  const spells = old.spells
    .filter((s) => !(s.tier === 0 && isKept(s.name)))
    .map((s) =>
      makeSpell({
        id: s.id ?? newId(),
        name: String(s.name ?? 'Unnamed spell'),
        notes: s.notes ?? '',
        // Tasks already finished stay out of the way.
        archived: Boolean(s.archived) || Boolean(!s.ritual && s.timesCast),
        createdAt: s.createdAt ?? now,
      }),
    )

  const days: Record<string, Day> = {}
  for (const d of oldDays) {
    const day = emptyDay(d.date)
    for (const p of d.prepared ?? []) {
      const done = { done: Boolean(p.done), doneAt: p.doneAt ?? null }
      const cantrip = p.tier === 0 && isKept(p.name) ? cantripFor(p.name) : undefined
      if (cantrip) day.cantrips.push({ cantripId: cantrip.id, name: cantrip.name, ...done })
      else day.items.push({ id: p.id ?? newId(), spellId: p.spellId ?? newId(), name: String(p.name ?? 'Unnamed spell'), cue: '', target: null, tier: null, ...done })
    }
    days[d.date] = day
  }

  const first = Object.keys(days).sort()[0] ?? today
  return rollOver(
    {
      ...state,
      onboarded: true,
      today,
      enrolledOn: first,
      spells,
      days,
      cantrips: kept.map((c) => ({ cantripId: c.id, option: c.options?.[0] ?? null, startsOn: today, endsOn: null })),
      xp,
      balance: 1,
      level,
      levelLog: [{ level, date: dayKey(now) }],
      seenLevel: level,
      settings: { ...state.settings, reduceMotion: Boolean(old.settings?.reduceMotion) },
    },
    now,
  )
}

/** Takes the repeat off a spell from when they had one. One-offs finished before today are archived, as they were already put away. */
function dropSchedule(saved: Spell & { recurrence?: unknown; doneOn?: string | null }, today: string): Spell {
  const { recurrence: _, doneOn, ...spell } = saved
  return doneOn ? { ...spell, due: null, archived: spell.archived || doneOn < today } : spell
}

/** Takes off the record of days a repeating spell was due. What was done is kept with the day's spells. */
function dropRoutines(saved: Day & { routines?: unknown }): Day {
  const { routines: _, ...day } = saved
  return day
}

/** The difficulty targets Read and Walk had built in, and what each called finished. */
const BUILT_IN: Record<string, { targets: string[]; finish: string }> = {
  reading: {
    targets: [2, 5, 10, 15, 20, 25, 30, 40, 50].map((n) => `${n} pages`),
    finish: 'The chosen number of pages read',
  },
  walking: {
    targets: [10, 15, 20, 25, 30, 40, 50, 60, 75].map((n) => `${n} minutes`),
    finish: 'The chosen number of minutes walked',
  },
}

/** Notes that starter spells used to come with, which only said the name again. */
const REPEATED_NOTES = new Set([
  '10 minutes walked',
  '20 minutes walked',
  '40 minutes walked',
  '10 minutes done',
  'One session finished',
  'One workout finished',
  'One meal cooked',
  'Fresh sheets on the bed',
  'One drawer sorted',
  'One bill paid',
  'One new dish cooked',
  'One meal shared',
  'One closet sorted',
  'One room sorted',
  '10 pages read',
  '15 minutes practiced',
  '20 minutes played',
  'One page written',
  'One hour spent',
  '20 pages read',
  '40 pages read',
  '30 minutes practiced',
  'One conversation had',
  '40 minutes played',
  'One piece played',
  'Two hours spent',
  'One call made',
  'One visit',
  'Ten minutes read',
  'One chapter finished',
  'Route walked',
  'Session finished',
  '20 minutes done',
  '15 minutes drawn',
  'One piece shown',
  '20 minutes run',
  'One class finished',
  'One session together',
  'One thing baked',
  'One letter written',
])

/** Clears a starter spell's note if it only said the name again. The player's own notes stay. */
const dropRepeatedNote = (s: Spell): Spell => (s.catalogId && REPEATED_NOTES.has(s.notes) ? { ...s, notes: '' } : s)

/** Takes the chosen weekdays off a cantrip, so it is there every day. */
function dropWeekdays(saved: Enrollment & { days?: unknown }): Enrollment {
  const { days: _, ...cantrip } = saved
  return cantrip
}

/** Moves the chosen target into the name of a spell that had built-in tiers. What was done keeps its target. */
function dropBuiltIn(state: GameState): GameState {
  const renamed = new Map<string, string>()
  const spells = state.spells.map((saved: Spell & { ladder?: string | null }) => {
    const { ladder, ...s } = saved
    const had = BUILT_IN[ladder ?? '']
    if (!had) return s
    const spell = { ...s, target: 1, declinedTarget: 0 }
    if (s.goal) return spell
    const target = had.targets[s.target - 1] ?? had.targets[0]
    const name = `${s.name} ${target}`
    renamed.set(s.id, name)
    return { ...spell, notes: s.notes === had.finish ? '' : s.notes }
  })
  return renameSpells({ ...state, spells }, renamed)
}

/** Gives spells new names, by id, along with what is still to do. What was done keeps the name it had. */
function renameSpells(state: GameState, renamed: Map<string, string>): GameState {
  if (renamed.size === 0) return state
  const spells = state.spells.map((s) => ({ ...s, name: renamed.get(s.id) ?? s.name }))
  const days = Object.fromEntries(
    Object.entries(state.days).map(([date, day]) => [
      date,
      {
        ...day,
        items: day.items.map((i) => {
          const name = renamed.get(i.spellId)
          return name && !i.done && date >= state.today ? { ...i, name, target: null, tier: null } : i
        }),
      },
    ]),
  )
  return { ...state, spells, days }
}

/** Starter spells whose names changed. The key is the old name. */
const NEW_NAMES: Record<string, { catalogId: string; name: string }> = {
  'Do a 10-minute beginner workout': { catalogId: 'lift', name: 'Do a beginner workout' },
  'Do a full-body workout with one lift a little heavier': { catalogId: 'lift-heavier', name: 'Do a lifting workout' },
}

/** Follows a starter spell's new name. One the player renamed keeps their name. */
const followNames = (state: GameState): GameState =>
  renameSpells(
    state,
    new Map(
      state.spells.flatMap((s) => {
        const now = NEW_NAMES[s.name]
        return now && now.catalogId === s.catalogId ? [[s.id, now.name] as const] : []
      }),
    ),
  )

/** Takes off weekly planning: its switch, and spells pencilled in for days that were never prepared. */
function dropWeek(saved: GameState & { tentative?: unknown }): GameState {
  const { tentative: _, ...state } = saved
  const { week: __, ...abilities } = (state.abilities ?? {}) as GameState['abilities'] & { week?: unknown }
  return { ...state, abilities }
}

/** Lists the cantrips that were on before the list kept them too. */
function listCantrips(state: GameState): GameState {
  const on = knownCantrips(state).map((e) => e.cantripId).filter((id) => findCantrip(state, id) && !state.savedCantrips.includes(id))
  return on.length === 0 ? state : { ...state, savedCantrips: [...on, ...state.savedCantrips] }
}

/** Takes off the answer to when the player likes to plan. Nothing ever used it. */
function dropPlanWhen(saved: GameState & { planWhen?: unknown }): GameState {
  const { planWhen: _, ...state } = saved
  return state
}

/**
 * Turns the choice of whether a cantrip repeats into a daily limit. Off was once a day. On
 * was up to three, so it never allows fewer than that now.
 */
function followSwitch(saved: GameState & { repeats?: Record<string, boolean> }): GameState {
  const { repeats, ...state } = saved
  if (!repeats) return state
  const limits = Object.entries(repeats).map(([id, on]) => [id, on ? Math.max(3, cantripById(id)?.limit ?? 1) : 1])
  return { ...state, castLimits: { ...state.castLimits, ...Object.fromEntries(limits) } }
}

/** Turns stored or imported data into a usable state, or a fresh one. */
export function hydrate(raw: unknown, now = Date.now()): GameState {
  if (!looksLikeSave(raw)) return initialState(now)
  const state = bringUpToDate(raw, now)
  return (raw as Partial<GameState>).milestones ? state : { ...state, milestones: milestonesPassed(state) }
}

function bringUpToDate(raw: unknown, now: number): GameState {
  if ((raw as { version?: number }).version !== 2) return listCantrips(rebalance(migrate(raw as OldSave, now)))
  const data = followSwitch(dropPlanWhen(dropWeek(raw as GameState)))
  const fresh = initialState(now)
  // Fields added since a save was written start at their defaults.
  const spells = data.spells.map((s) => dropRepeatedNote(makeSpell(dropSchedule(s, data.today))))
  const cantrips = data.cantrips.map(dropWeekdays)
  const days = Object.fromEntries(Object.entries(data.days).map(([date, day]) => [date, dropRoutines(day)]))
  const settings = { ...fresh.settings, ...data.settings }
  const current = followNames(dropBuiltIn({ ...fresh, ...data, balance: data.balance ?? 1, xpFrom: data.xpFrom ?? BALANCE_BEGAN, spells, cantrips, days, settings }))
  return listCantrips(keepLevel(rebalance(rollOver({ ...current, spells: matchWards(current.spells.map(matchTier)) }, now))))
}

/** The save as this tab last read or wrote it. */
let known: string | null = null

/** Reads a save. Null if it isn't one, or is too damaged to use. */
function read(raw: string, now: number): GameState | null {
  try {
    const data = JSON.parse(raw)
    return looksLikeSave(data) ? hydrate(data, now) : null
  } catch {
    return null
  }
}

export function load(now = Date.now()): GameState {
  try {
    known = localStorage.getItem(STORAGE_KEY)
    const raw = known ?? localStorage.getItem(OLD_KEY)
    if (!raw) return initialState(now)
    const state = read(raw, now)
    if (state) return state
    // Starting fresh writes over it, so it is kept first.
    if (localStorage.getItem(UNREADABLE_KEY) === null) localStorage.setItem(UNREADABLE_KEY, raw)
  } catch {
    // No storage, such as in private browsing. The session still works in memory.
  }
  return initialState(now)
}

/**
 * The save another tab has written since this one last looked. Null if there is none.
 * Without it, a tab left open would write its old copy over what was done in the other.
 */
export function changedElsewhere(now = Date.now()): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null || raw === known) return null
    const state = read(raw, now)
    if (state) known = raw
    return state
  } catch {
    return null
  }
}

export function save(state: GameState): void {
  try {
    const raw = JSON.stringify(state)
    localStorage.setItem(STORAGE_KEY, raw)
    known = raw
  } catch {
    // Private browsing or a full quota. The session still works in memory.
  }
}

/**
 * Removes the copies kept in case something went wrong: the first version's save and one that
 * couldn't be read. A save set aside for testing stays, because Settings shows it and offers it back.
 */
export function eraseCopies(): void {
  try {
    localStorage.removeItem(OLD_KEY)
    localStorage.removeItem(UNREADABLE_KEY)
  } catch {
    // No storage, so there are no copies.
  }
}

export function hasSetAside(): boolean {
  try {
    return localStorage.getItem(DEBUG_KEY) !== null
  } catch {
    return false
  }
}

/** Keeps the first save set aside, so testing further never replaces it. False if it could not be kept. */
export function setAside(state: GameState): boolean {
  try {
    if (!hasSetAside()) localStorage.setItem(DEBUG_KEY, JSON.stringify(state))
    return hasSetAside()
  } catch {
    return false
  }
}

/** Puts the real save back and returns it. The copy goes only once it is stored again. */
export function putBack(now = Date.now()): GameState | null {
  try {
    const raw = JSON.parse(localStorage.getItem(DEBUG_KEY) ?? 'null')
    if (!looksLikeSave(raw)) return null
    const state = hydrate(raw, now)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    localStorage.removeItem(DEBUG_KEY)
    return state
  } catch {
    return null
  }
}

export const exportFile = (state: GameState) => download(JSON.stringify(state, null, 2), state.today)

const stored = () => localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(OLD_KEY)

/** Whether this device has a save at all, readable or not. */
export function hasStored(): boolean {
  try {
    return stored() !== null
  } catch {
    return false
  }
}

/** Exports the save exactly as it is stored, for when the app can't open it. */
export function exportStored(now = Date.now()): void {
  const raw = stored()
  if (raw !== null) download(raw, dayKey(now))
}

function download(text: string, day: string): void {
  const blob = new Blob([text], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `spell-slots-${day}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export async function importFile(file: File): Promise<GameState> {
  const parsed = JSON.parse(await file.text())
  if (!looksLikeSave(parsed)) throw new Error('Not a Spell Slots backup')
  const state = hydrate(parsed)
  if (!hasProgress(parsed) || !isWhole(state)) throw new Error('A damaged Spell Slots backup')
  return state
}
