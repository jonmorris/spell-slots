import { CANTRIPS } from './catalog'
import { XP_PER_DAY, levelForXp, levelInfo } from './config'
import { dayKey } from './date'
import { EVERY_DAY, emptyDay, initialState, makeSpell, newId, rollOver } from './state'
import type { Day, GameState } from './types'

export const STORAGE_KEY = 'spell-slots/v2'
/** The first version's save. It is read once and never changed. */
export const OLD_KEY = 'spell-slots/v1'

/** The real save, set aside while levels are being tested. */
export const DEBUG_KEY = 'spell-slots/before-debug'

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
  const cantripFor = (name = '') => CANTRIPS.find((c) => c.name.toLowerCase() === name.trim().toLowerCase())

  const awarded = oldDays
    .filter((d) => d.prepared?.some((p) => p.done && p.tier !== 0))
    .map((d) => d.date)
  const earned = oldLevel((old.xpBanked ?? 0) + (old.today.xpEarned ?? 0))
  const xp = Math.max(awarded.length * XP_PER_DAY, levelInfo(earned).xp)
  const level = Math.max(earned, levelForXp(xp))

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
        recurrence: s.ritual ? { kind: 'daily' } : { kind: 'none' },
        archived: Boolean(s.archived),
        createdAt: s.createdAt ?? now,
        doneOn: !s.ritual && s.timesCast ? (s.lastCastOn ?? null) : null,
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
      cantrips: kept.map((c) => ({ cantripId: c.id, days: EVERY_DAY, option: c.options?.[0] ?? null, startsOn: today, endsOn: null })),
      xp,
      awarded,
      level,
      levelLog: [{ level, date: dayKey(now) }],
      seenLevel: level,
      settings: { reduceMotion: Boolean(old.settings?.reduceMotion) },
    },
    now,
  )
}

/** Turns stored or imported data into a usable state, or a fresh one. */
export function hydrate(raw: unknown, now = Date.now()): GameState {
  if (!looksLikeSave(raw)) return initialState(now)
  if ((raw as { version?: number }).version !== 2) return migrate(raw as OldSave, now)
  const data = raw as GameState
  const fresh = initialState(now)
  // Fields added since a save was written start at their defaults.
  const spells = data.spells.map((s) => makeSpell(s))
  return rollOver({ ...fresh, ...data, spells, settings: { ...fresh.settings, ...data.settings } }, now)
}

export function load(now = Date.now()): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(OLD_KEY)
    return raw ? hydrate(JSON.parse(raw), now) : initialState(now)
  } catch {
    return initialState(now)
  }
}

export function save(state: GameState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Private browsing or a full quota. The session still works in memory.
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

export function exportFile(state: GameState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `spell-slots-${state.today}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export async function importFile(file: File): Promise<GameState> {
  const parsed = JSON.parse(await file.text())
  if (!looksLikeSave(parsed)) throw new Error('Not a Spell Slots backup')
  return hydrate(parsed)
}
