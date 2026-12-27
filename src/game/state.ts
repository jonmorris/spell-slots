import { ABILITIES, abilityOn } from './abilities'
import { applyCampaign, fillRuns, followCast, moveRunUp, readyCampaign, type CampaignAction } from './campaigns'
import { cheerFor } from './cheers'
import { cantripById, HIGHER, TREE, type CatalogEntry } from './catalog'
import { BONUS, CONFIG_VERSION, HIGHEST_LIMIT, MAX_LEVEL, MAX_TIERS, PAID_CASTS, PAID_TASKS, SUGGEST_AFTER, XP, levelForXp, levelInfo, tierPracticed, tierXp } from './config'
import { VARIATIONS } from './interests'
import { ASK_AGAIN, isEligible } from './mastery'
import { addDays, dayKey, daysBetween, formatDay } from './date'
import { applyLongTerm, nextSteps, recogniseBooks, settle, type LongTermAction } from './longterm'
import { openBook, openSpells } from './books'
import { closeMilestone, type ReachedMilestone } from './milestones'
import { practiceDates } from './practice'
import { applyMessage, keepMilestone, offerIntro, ROPES, TIPS, type MessageAction } from './messages'
import { INTRO_ID, noteIntro, startIntro, type IntroAction } from './intro'
import { applyQuest, type QuestAction } from './quests'
import { fillRepeats, setRepeat } from './repeats'
import { applySideQuest, type SideQuestAction } from './sidequests'
import { answerTier, daysTowards, isAdded, isEarned, paidTier, putAway, sayReady, tierOf } from './tiers'
import { isWard, matchWards } from './tree'
import type { AbilityId, CantripRecord, Collection, Day, Done, Enrollment, FrameId, Goal, GameState, Item, MasteryAnswer, Spell, Tick } from './types'

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export const emptyDay = (date: string): Day => ({ date, items: [], cantrips: [], extras: [] })

export function makeSpell(partial: Partial<Spell> & { name: string }): Spell {
  return {
    id: newId(),
    notes: '',
    due: null,
    checklist: [],
    cue: '',
    fallback: '',
    tiers: null,
    pastTiers: [],
    target: 1,
    catalogId: null,
    archived: false,
    createdAt: Date.now(),
    declinedTarget: 0,
    eligibleOn: null,
    askAfter: null,
    learned: null,
    goal: null,
    ward: false,
    repeat: [],
    ...partial,
  }
}

export function initialState(now = Date.now()): GameState {
  const today = dayKey(now)
  return {
    version: 2,
    onboarded: false,
    today,
    enrolledOn: today,
    spells: [],
    cantrips: [],
    savedCantrips: [],
    writtenCantrips: [],
    castLimits: {},
    days: { [today]: emptyDay(today) },
    xp: 0,
    balance: CONFIG_VERSION,
    xpFrom: today,
    level: 1,
    levelLog: [{ level: 1, date: today }],
    seenLevel: 1,
    preferredLimit: null,
    concentration: null,
    abilities: {},
    interest: null,
    combinations: [],
    books: [],
    challenges: [],
    campaigns: [],
    accomplishments: [],
    signature: null,
    earned: [],
    bought: [],
    sideQuest: null,
    quests: [],
    runs: [],
    milestones: { spells: 0, days: 0 },
    messages: [],
    settings: { reduceMotion: false, vibrate: true, sound: false, holdToCast: true, frame: 'metal', southern: false, foldCantrips: false },
  }
}

/* ---------------------------------------------------------------- selectors */

/** Whether a spell can still be suggested and prepared. */
export const isOpen = (spell: Spell) => !spell.archived && !spell.learned && !spell.goal?.finishedOn

export const getDay = (state: GameState, date: string): Day => state.days[date] ?? emptyDay(date)

export const capacity = (state: GameState) => levelInfo(state.level).slots

/** How many cantrips can be on. One learned from a mastered spell brings a place of its own, but only one does. */
export const cantripLimit = (state: GameState, withLearned = hasLearned(state, knownCantrips(state).map((e) => e.cantripId))) =>
  levelInfo(state.level).cantrips + (withLearned ? 1 : 0)

const hasLearned = (state: GameState, cantripIds: string[]) => state.spells.some((s) => s.learned && cantripIds.includes(s.id))

/** Whether these cantrips can all be on together. */
export const cantripsFit = (state: GameState, ids: string[]) => ids.length <= cantripLimit(state, hasLearned(state, ids))
export const planLimit = (state: GameState) =>
  Math.min(capacity(state), state.preferredLimit ?? capacity(state))

export const freeSlots = (state: GameState, date: string) =>
  Math.max(0, planLimit(state) - getDay(state, date).items.length)

export const isRitual = (spell: Spell) => spell.checklist.length > 0

const enrolledOnDate = (e: Enrollment, date: string) =>
  e.startsOn <= date && (e.endsOn === null || date < e.endsOn)

/** Cantrips that are still known, counted against the limit. */
export const knownCantrips = (state: GameState) => state.cantrips.filter((e) => e.endsOn === null)

/** A cantrip from the starter list or one the player wrote. Not one learned from a spell. */
export const findCantrip = (state: GameState, id: string): CatalogEntry | undefined =>
  state.writtenCantrips.find((c) => c.id === id) ?? cantripById(id)

/** How many times a day a cantrip can be cast. One learned from a spell starts at once. */
export const castLimit = (state: GameState, cantripId: string): number =>
  state.castLimits[cantripId] ?? cantripById(cantripId)?.limit ?? 1

/** How many times a cantrip was cast on its day. */
export const timesCast = (c: CantripRecord): number => (c.done ? (c.times ?? 1) : 0)

export interface OwnCantrip {
  id: string
  name: string
  finish: string
  on: boolean
  /** Written by the player, so it can be renamed, and removing it deletes it. */
  written: boolean
  /** A change that waits for tomorrow, because today's place is already used. */
  tomorrow: 'starts' | 'stops' | null
}

/** Every cantrip the player has, on or off, in an order that turning one on or off never changes. */
export function ownCantrips(state: GameState): OwnCantrip[] {
  const ids = [...state.savedCantrips, ...state.spells.filter((s) => s.learned).map((s) => s.id)]
  return ids.flatMap((id) => {
    const e = state.cantrips.find((c) => c.cantripId === id) ?? { cantripId: id, option: null, startsOn: state.today, endsOn: state.today }
    const info = cantripInfo(state, e)
    if (!info) return []
    const on = e.endsOn === null
    const tomorrow = on && e.startsOn > state.today ? 'starts' : !on && e.endsOn! > state.today ? 'stops' : null
    return [{ id, ...info, on, written: state.writtenCantrips.some((c) => c.id === id), tomorrow }]
  })
}

/** What a known cantrip is called and what finishes it, from the catalog or the spell it was. */
export function cantripInfo(state: GameState, e: Enrollment): { name: string; finish: string } | null {
  const entry = findCantrip(state, e.cantripId)
  if (entry) return { name: e.option ? `${entry.name} (${e.option})` : entry.name, finish: entry.finish ?? '' }
  const spell = state.spells.find((s) => s.id === e.cantripId)
  return spell ? { name: spell.name, finish: spell.learned?.minimum ?? '' } : null
}

/** The tiers a spell can be prepared at, easiest first. They need the Custom tiers ability on. */
export function tiersOf(state: GameState, spell: Spell): string[] {
  if (spell.goal || spell.ward) return []
  return abilityOn(state, 'ladders') ? (spell.tiers ?? []) : []
}

export function targetLabel(state: GameState, spell: Spell, tier = spell.target): string | null {
  if (spell.goal) return `${spell.goal.session} ${spell.goal.unit}`
  return tiersOf(state, spell)[tier - 1] ?? null
}

/** When a spell is due, in words. Empty without a due date. */
export const spellNote = (spell: Spell, today: string) =>
  spell.due
    ? `Due ${formatDay(spell.due, today).replace(/^(Today|Tomorrow|Yesterday)$/, (d: string) => d.toLowerCase())}`
    : ''

/** The next day after tomorrow a spell is prepared for, since only today and tomorrow have a screen. */
export function preparedLater(state: GameState, spellId: string): string | null {
  const tomorrow = addDays(state.today, 1)
  return Object.keys(state.days)
    .filter((d) => d > tomorrow && state.days[d].items.some((i) => i.spellId === spellId))
    .sort()[0] ?? null
}

/** Only an uncast spell can make room, and only when one swap is enough. */
export function canSwap(state: GameState, date: string): boolean {
  const { items } = getDay(state, date)
  return items.some((i) => !i.done) && items.length <= planLimit(state)
}

/** Whether anything has ever been cast or held. */
export const hasCast = (state: GameState): boolean =>
  Object.values(state.days).some((d) => d.items.some((i) => i.done))

/**
 * The last day before a date that had spells, and which of them can be prepared again, cast or
 * not. A day with only repeats on it, none of them done, is passed over: the player may not have been there.
 * One with only steps of a campaign's plan is too, since those are done once.
 * So is a rest day, which is no plan to copy.
 */
export function lastSpells(state: GameState, date: string): { from: string; spells: Spell[] } | null {
  const from = Object.keys(state.days)
    .filter((d) => d < date && !state.days[d].rest && state.days[d].items.some((i) => (!i.repeat || i.done) && !i.step))
    .sort()
    .pop()
  if (!from) return null
  const { cantrips } = getDay(state, date)
  const spells = state.days[from].items.flatMap((i) => state.spells.find((s) => s.id === i.spellId && isOpen(s)) ?? [])
  return { from, spells: spells.filter((s) => !cantrips.some((c) => c.cantripId === s.id || c.cantripId === s.catalogId)) }
}

export interface Suggestions {
  /** What the last day had, in its order. */
  last: Spell[]
  /** The next step of each campaign. */
  campaigns: Spell[]
  due: Spell[]
  /** Everything else, what was prepared most recently first. */
  rest: Spell[]
}

/** What to offer while preparing a date. Each spell appears once. */
export function suggestions(state: GameState, date: string): Suggestions {
  const planned = new Set(getDay(state, date).items.map((i) => i.spellId))
  const again = (lastSpells(state, date)?.spells ?? []).filter((s) => !planned.has(s.id))
  const steps = new Set(nextSteps(state))
  const out: Suggestions = { last: again, campaigns: [], due: [], rest: [] }
  for (const spell of state.spells) {
    if (!isOpen(spell) || planned.has(spell.id) || again.includes(spell)) continue
    if (steps.has(spell.id)) out.campaigns.push(spell)
    else if (spell.due && spell.due <= date) out.due.push(spell)
    else out.rest.push(spell)
  }
  const last = new Map<string, string>()
  for (const d of Object.keys(state.days).filter((d) => d < date).sort())
    for (const i of state.days[d].items) last.set(i.spellId, d)
  out.rest.sort((a, b) => (last.get(b.id) ?? '').localeCompare(last.get(a.id) ?? ''))
  return out
}

/** The next target to offer, once the current one has been met often enough. */
export function suggestedTarget(state: GameState, spell: Spell): number | null {
  if (spell.target >= tiersOf(state, spell).length) return null
  const next = spell.target + 1
  if (spell.declinedTarget >= next) return null
  const label = targetLabel(state, spell)
  let count = 0
  for (const day of Object.values(state.days))
    count += day.items.filter((i) => i.spellId === spell.id && i.done && i.target === label).length
  return count >= SUGGEST_AFTER ? next : null
}

export function totals(state: GameState, since = '') {
  let spells = 0
  let cantrips = 0
  let extras = 0
  for (const day of Object.values(state.days)) {
    if (day.date < since) continue
    spells += day.items.filter((i) => i.done).length
    cantrips += day.cantrips.reduce((sum, c) => sum + timesCast(c), 0)
    extras += day.extras.length
  }
  return { spells, cantrips, extras }
}

/** The spell being concentrated on, while it is prepared today and not yet cast. */
export function concentratingOn(state: GameState): Item | null {
  const id = state.concentration?.itemId
  return getDay(state, state.today).items.find((i) => i.id === id && !i.done) ?? null
}

/** Milliseconds on the timer. Derived from the clock, so it counts while the app is closed. */
export function timerElapsed(state: GameState, now: number): number {
  const timer = state.concentration?.timer
  if (!timer) return 0
  return timer.elapsed + (timer.runningSince === null ? 0 : Math.max(0, now - timer.runningSince))
}

/**
 * Yesterday's wards that can still be marked. A ward holds until the day is over, so the
 * next day is a fair time to say so. After that it is never asked about again. One marked
 * today stays, so it can be undone.
 */
export const wardsToMark = (state: GameState): Item[] =>
  getDay(state, addDays(state.today, -1)).items.filter((i) => i.ward && !i.closed && (!i.done || i.late))

/* ---------------------------------------------------------------- rollover */

/** Adds the cantrips known on a date. Safe to run any number of times. */
function materialize(state: GameState, date: string): Day {
  const day = getDay(state, date)
  const cantrips = [...day.cantrips]
  for (const e of state.cantrips) {
    if (!enrolledOnDate(e, date)) continue
    if (cantrips.some((c) => c.cantripId === e.cantripId)) continue
    const info = cantripInfo(state, e)
    if (!info) continue
    cantrips.push({ cantripId: e.cantripId, name: info.name, done: false, doneAt: null })
  }
  return { ...day, cantrips }
}

const putDay = (state: GameState, day: Day): GameState => ({
  ...state,
  days: { ...state.days, [day.date]: day },
})

/** Changes a day's plan. On a rest day that is what it set aside, so the change only shows if the rest is undone. */
export function onPlan(state: GameState, date: string, change: (state: GameState) => GameState): GameState {
  const day = getDay(state, date)
  if (!day.rest) return change(state)
  const changed = change(putDay(state, { ...day, items: day.rest.aside, rest: undefined }))
  return putDay(state, { ...day, rest: { aside: getDay(changed, date).items } })
}

const refreshToday = (state: GameState) => putDay(state, materialize(state, state.today))

/**
 * Moves to the current date, recording the cantrips known on any days missed. Repeats are
 * prepared for today and tomorrow, never for a day that was missed. Each date is filled once,
 * as it comes into view, so what the player takes off stays off.
 */
export function rollOver(state: GameState, now: number): GameState {
  const today = addDays(dayKey(now), state.debugDays ?? 0)
  if (today <= state.today) return refreshToday(state)
  let next = state
  // Bounded so a wildly wrong clock can't hang the app.
  let date = addDays(state.today, 1)
  for (let i = 0; date <= today && i < 800; i++, date = addDays(date, 1)) {
    next = putDay(next, materialize(next, date))
  }
  const seen = addDays(state.today, 1)
  next = refreshToday({ ...next, today })
  if (today > seen) next = fillRepeats(next, today)
  return fillRuns(fillRepeats(next, addDays(today, 1)))
}

/* ---------------------------------------------------------------- actions */

export type SpellDraft = Partial<Omit<Spell, 'id'>> & { name: string }

export type Action =
  | LongTermAction
  | SideQuestAction
  | QuestAction
  | IntroAction
  | MessageAction
  | CampaignAction
  /** Prepares several in order, as far as the slots go. */
  | { type: 'prepareAll'; date: string; spellIds: string[] }
  /** Prepares spells from the last day that had any, as far as the slots go. */
  | { type: 'carryOver'; date: string; spellIds: string[] }
  | { type: 'tick'; now: number }
  | { type: 'finishSetup' }
  | { type: 'addSpell'; spell: SpellDraft; prepare?: string; id?: string }
  /** `replace` is the prepared item that gives up its slot for it. */
  | { type: 'addFromBook'; catalogId: string; prepare?: string; replace?: string }
  /** Leaves an earned tier on the skill tree for later. */
  | { type: 'declineTier'; catalogId: string }
  | { type: 'moveUp'; catalogId: string }
  /** Opens a harder spell for someone who can already do it, and adds it. */
  | { type: 'sayReady'; catalogId: string }
  | { type: 'openBook'; bookId: string }
  | { type: 'updateSpell'; id: string; patch: Partial<Spell> }
  | { type: 'deleteSpell'; id: string }
  | { type: 'prepare'; date: string; spellId: string }
  /** Chooses the weekdays a spell is prepared on by itself, from tomorrow. None stops it. */
  | { type: 'setRepeat'; spellId: string; weekdays: number[] }
  | { type: 'unprepare'; date: string; itemId: string }
  /** Puts a spell in a prepared one's place. Nothing changes if it can't go there. */
  | { type: 'swap'; date: string; itemId: string; spellId: string }
  | { type: 'setCue'; date: string; itemId: string; cue: string }
  | { type: 'tickItem'; date: string; itemId: string; index: number }
  | { type: 'resize'; date: string; itemId: string; tier: number }
  /** Moves one of today's to a later date. On a full one, `replace` is the item that gives up its slot. */
  | { type: 'reschedule'; itemId: string; to: string; replace?: string }
  /** Makes today or a later date a rest day, or undoes that, which brings back what was prepared. */
  | { type: 'setRest'; date: string; on: boolean }
  /** `amount` is what a multi-day session came to, if not the usual. */
  | { type: 'toggleItem'; itemId: string; now?: number; amount?: number }
  /** Marks one of yesterday's wards held, or takes that back. */
  | { type: 'holdLate'; itemId: string; now?: number }
  /** Closes the question about yesterday's ward. */
  | { type: 'closeWard'; itemId: string }
  /** Casts a cantrip, once more if it repeats and has casts left today. One that doesn't is undone by a second tap. */
  | { type: 'toggleCantrip'; cantripId: string; now?: number }
  /** Takes back one cast of a cantrip. */
  | { type: 'uncastCantrip'; cantripId: string }
  | { type: 'setCastLimit'; cantripId: string; limit: number }
  /** Writes a cantrip, off until it is turned on, or changes one the player wrote. */
  | { type: 'writeCantrip'; cantripId: string; name: string; limit: number }
  | { type: 'enroll'; cantripId: string; option?: string | null }
  /** `keep` leaves a learned one as a cantrip that is off, instead of a spell again. */
  | { type: 'unenroll'; cantripId: string; keep?: boolean }
  /** Keeps a cantrip in the Spellbook for later, or stops keeping it. */
  | { type: 'saveCantrip'; cantripId: string; on: boolean }
  | { type: 'answerMastery'; spellId: string; answer: MasteryAnswer }
  /** Keeps the eligibility for when there is room. */
  | { type: 'saveMastery'; spellId: string }
  /** `replace` is a known cantrip to give up for it. */
  | { type: 'learnCantrip'; spellId: string; minimum: string; replace?: string }
  | { type: 'concentrate'; itemId: string }
  | { type: 'stopConcentrating' }
  | { type: 'runTimer'; now: number }
  | { type: 'pauseTimer'; now: number }
  | { type: 'setAbility'; id: AbilityId; on: boolean }
  | { type: 'setLimit'; limit: number | null }
  | { type: 'setReduceMotion'; value: boolean }
  | { type: 'setVibrate'; value: boolean }
  | { type: 'setSound'; value: boolean }
  /** Whether the player's seasons are the southern ones, for the quest board. */
  | { type: 'setSouthern'; value: boolean }
  | { type: 'setHoldToCast'; value: boolean }
  | { type: 'setFoldCantrips'; value: boolean }
  | { type: 'setFrame'; frame: FrameId }
  /** Takes the next level the XP has reached. Two waiting are claimed one at a time. */
  | { type: 'claimLevel' }
  | { type: 'closeMilestone'; milestone: ReachedMilestone }
  /** For testing: gives enough XP for the next level, which then waits to be claimed. */
  | { type: 'debugLevelUp' }
  /** For testing: goes straight to a level, up or down, with nothing left to claim. */
  | { type: 'debugSetLevel'; level: number }
  | { type: 'debugEarnTier' }
  /** For testing: moves to the next date and stays that far ahead of the real one. */
  | { type: 'debugNextDay'; now: number }
  | { type: 'replaceState'; state: GameState }

const stamp = (done: boolean, now: number): Done => ({
  done,
  doneAt: done ? now : null,
  timeZone: done ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined,
})

export interface XpEntry {
  id: string
  name: string
  xp: number
}

/** What a cast spell gave. Every one gave the same before tiers did. */
const castXp = (item: Item): number => item.xp ?? XP.spell

/**
 * What casting a prepared spell gives now: for its tier on the skill tree or its own tier,
 * whichever is higher. One of its own, or one opened by saying so, pays as high as it has been
 * practiced for before today.
 */
export function xpToCast(state: GameState, item: Item): number {
  const { catalogId = null } = state.spells.find((s) => s.id === item.spellId) ?? {}
  const own = item.tier && item.tier > 1 ? Math.min(item.tier, tierPracticed(practiceDates(state, item.spellId).filter((d) => d < state.today).length)) : 1
  return tierXp(Math.max(catalogId ? paidTier(state, catalogId) : 1, own))
}

/** Whether everything prepared for a day was done, going by what was prepared when it first was. */
export const isFinished = (day: Day): boolean =>
  Boolean(day.finishedWith?.length) && day.finishedWith!.every((id) => day.items.some((i) => i.id === id && i.done))

/** Which finished day this is, counting from the first. Days in between that weren't finished, or had nothing, don't matter. */
const finishedDaysUpTo = (state: GameState, date: string) => Object.values(state.days).filter((d) => d.date <= date && isFinished(d)).length

function bonuses(state: GameState, date: string): XpEntry[] {
  if (!isFinished(getDay(state, date))) return []
  const day = { id: 'day', name: 'Did everything you prepared', xp: BONUS.day }
  return finishedDaysUpTo(state, date) % 3 === 0 ? [day, { id: 'third', name: 'Bonus for every 3rd day', xp: BONUS.third }] : [day]
}

/** Everything completed on a date, with what each is worth. The XP paid and the XP log both come from this. */
export function xpEntries(state: GameState, date: string): XpEntry[] {
  const day = getDay(state, date)
  const finished = state.accomplishments.filter((a) => a.date === date && a.kind !== 'book' && a.xp !== 0)
  return [
    ...day.items.filter((i) => i.done).map((i) => ({ id: i.id, name: [i.name, i.target].filter(Boolean).join(' · '), xp: castXp(i) })),
    ...day.cantrips.filter((c) => c.done).map((c) => {
      const times = timesCast(c)
      return { id: c.cantripId, name: times > 1 ? `${c.name} · ${times} times` : c.name, xp: XP.cantrip * Math.min(times, PAID_CASTS) }
    }),
    ...day.extras.slice(0, PAID_TASKS).map((x) => ({ id: x.id, name: x.name, xp: XP.extra })),
    ...finished.map((a) => ({ id: a.id, name: `Finished ${a.name}`, xp: a.xp ?? XP.finish })),
    ...(day.ahead ? [{ id: 'ahead', name: 'Planned tomorrow', xp: XP.ahead }] : []),
    ...bonuses(state, date),
  ]
}

const sum = (entries: XpEntry[]) => entries.reduce((total, e) => total + e.xp, 0)

/** What everything completed on a date is worth. */
export const xpEarned = (state: GameState, date: string): number => sum(xpEntries(state, date))

/**
 * What gave XP, newest day first. It always adds up to the player's XP. `other` is what
 * can't be itemized: XP from under the first balance, or from the debug buttons.
 */
export function xpLog(state: GameState): { days: { date: string; xp: number; entries: XpEntry[] }[]; other: number } {
  const days = Object.keys(state.days)
    .filter((date) => date >= state.xpFrom && date <= state.today)
    .sort()
    .reverse()
    .map((date) => ({ date, xp: xpEarned(state, date), entries: xpEntries(state, date) }))
    .filter((day) => day.xp > 0)
  let other = state.xp - days.reduce((total, day) => total + day.xp, 0)
  // More than was paid means the oldest days here are from before the balance changed.
  while (other < 0 && days.length > 0) other += days.pop()!.xp
  return { days, other }
}

/** Whether the XP has reached a level the player hasn't claimed yet. It waits as long as it takes. */
export const levelReady = (state: GameState): boolean => levelForXp(state.xp) > state.level

/** Moves to a level, noting the date for any that are new. */
function setLevel(state: GameState, level: number): GameState {
  if (level === state.level) return state
  const levelLog = state.levelLog.filter((l) => l.level <= level)
  for (let l = state.level + 1; l <= level; l++) levelLog.push({ level: l, date: state.today })
  return { ...state, level, levelLog, seenLevel: Math.max(state.seenLevel, level) }
}

/**
 * Sets the XP. A new level waits to be claimed, but one that an undo took back returns by
 * itself: it was already celebrated.
 */
export function reachXp(state: GameState, xp: number): GameState {
  const reached = levelForXp(xp)
  return setLevel({ ...state, xp }, Math.min(reached, Math.max(state.level, state.seenLevel)))
}

/**
 * For testing: goes straight to a level. What today gave stays on top of the level's own XP
 * where it fits, so undoing a cast doesn't take the level back. Going down forgets the levels
 * and abilities above, so they can be reached and offered again.
 */
function jumpToLevel(state: GameState, to: number): GameState {
  const { level, xp } = levelInfo(to)
  const room = level < MAX_LEVEL ? levelInfo(level + 1).xp - xp - 1 : Infinity
  const above = new Set<string>(ABILITIES.filter((a) => a.level > level).map((a) => a.id))
  return {
    ...setLevel(state, level),
    xp: xp + Math.min(room, xpEarned(state, state.today)),
    seenLevel: level,
    abilities: Object.fromEntries(Object.entries(state.abilities).filter(([id]) => !above.has(id))),
  }
}

/** How much the player planned for a day, so not repeats. Choosing to rest counts, on top of anything it set aside. */
const planned = (day: Day) =>
  [...day.items, ...(day.rest?.aside ?? [])].filter((i) => !i.repeat).length + (day.rest ? 1 : 0)

/**
 * Notes that today was used to prepare for tomorrow, and takes the note off once nothing
 * is left there. It is kept on the day, not worked out from tomorrow's spells, so ones
 * moved there earlier were never paid for and can't cost XP when they are removed. What a
 * repeat put there isn't the player preparing, so it doesn't count.
 */
function noteAhead(before: GameState, after: GameState): GameState {
  if (before.today !== after.today) return after
  const tomorrow = addDays(after.today, 1)
  const had = planned(getDay(before, tomorrow))
  const has = planned(getDay(after, tomorrow))
  const day = getDay(after, after.today)
  const ahead = has > had || (has > 0 && Boolean(day.ahead))
  return ahead === Boolean(day.ahead) ? after : putDay(after, { ...day, ahead })
}

/** Notes the items that made a day finished, once everything prepared for it is done. A rest day never becomes one. */
function noteFinishedDay(state: GameState, date: string): GameState {
  const day = getDay(state, date)
  if (day.rest || isFinished(day) || day.items.length === 0 || !day.items.every((i) => i.done)) return state
  return putDay(state, { ...day, finishedWith: day.items.map((i) => i.id) })
}

/** Today can become finished with any action. Yesterday only can by marking a ward late. */
const noteFinished = (state: GameState, action: Action): GameState =>
  noteFinishedDay(action.type === 'holdLate' ? noteFinishedDay(state, addDays(state.today, -1)) : state, state.today)

/** XP from wards marked the day after, and from the finished day that can make. Nothing else about a day that is over can pay. */
export const lateXp = (state: GameState, date: string) =>
  getDay(state, date).items.reduce((total, i) => (i.done && i.late ? total + castXp(i) : total), 0) + sum(bonuses(state, date))

/** The XP an action gave, or took back when it is below 0. */
export function xpChange(before: GameState, after: GameState): number {
  const yesterday = addDays(after.today, -1)
  return xpEarned(after, after.today) - xpEarned(before, after.today) + lateXp(after, yesterday) - lateXp(before, yesterday)
}

/** Pays the difference an action made to today, so undoing takes back exactly what was given. */
function pay(before: GameState, after: GameState): GameState {
  const change = xpChange(before, after)
  return change === 0 ? after : reachXp(after, after.xp + change)
}

/** A fresh checklist for one occurrence, keeping any ticks already made on it. */
function checklistFor(spell: Spell, before: Tick[] = []): { checklist?: Tick[] } {
  if (!isRitual(spell)) return {}
  return {
    checklist: spell.checklist.map((text) => ({ text, done: before.some((t) => t.text === text && t.done) })),
  }
}

/** What is still to do, brought in line with a spell that has changed. */
const followSpell = (item: Item, spell: Spell): Item => ({
  ...item,
  name: spell.name,
  checklist: checklistFor(spell, item.checklist).checklist,
  // A ward is held all day, so it has no time or amount.
  ...(spell.ward ? { ward: true, cue: '', target: null, tier: null } : { ward: undefined }),
})

/** Whether a spell is one of a day's cantrips. */
const isCantripOn = (day: Day, spell: Spell) => day.cantrips.some((c) => c.cantripId === spell.id || c.cantripId === spell.catalogId)

/**
 * Makes a day a rest day. What wasn't done yet is set aside, so nothing is left to do and
 * undoing the rest brings it back, apart from what no longer fits, is archived or became a cantrip since.
 */
function setRest(state: GameState, date: string, on: boolean): GameState {
  const day = getDay(state, date)
  if (date < state.today || on === Boolean(day.rest)) return state
  if (on) return putDay(state, { ...day, items: day.items.filter((i) => i.done), rest: { aside: day.items.filter((i) => !i.done) } })
  const { rest, ...open } = day
  // As many as the level allows, so a limit lowered since takes nothing off.
  const back = rest!.aside.flatMap((item) => {
    if (item.step) return day.items.some((i) => i.spellId === item.spellId) ? [] : [item]
    const spell = state.spells.find((s) => s.id === item.spellId)
    if (!spell || !isOpen(spell) || day.items.some((i) => i.spellId === spell.id) || isCantripOn(day, spell)) return []
    return [followSpell(item, spell)]
  })
  return putDay(state, { ...open, items: [...day.items, ...back.slice(0, Math.max(0, capacity(state) - day.items.length))] })
}

export function prepare(state: GameState, date: string, spellId: string): GameState {
  const spell = state.spells.find((s) => s.id === spellId)
  const day = getDay(state, date)
  if (!spell || !isOpen(spell) || date < state.today) return state
  if (day.items.some((i) => i.spellId === spellId) || freeSlots(state, date) === 0) return state
  // One occurrence can't count as both a cantrip and a spell.
  if (isCantripOn(day, spell)) return state
  const item: Item = {
    id: newId(),
    spellId,
    name: spell.name,
    cue: spell.cue,
    target: targetLabel(state, spell),
    tier: tiersOf(state, spell).length > 0 ? spell.target : null,
    ...checklistFor(spell),
    ...(spell.ward ? { ward: true } : {}),
    done: false,
    doneAt: null,
  }
  return putDay(state, { ...day, items: [...day.items, item] })
}

/** What a session is recorded as. Undoing it puts the usual amount back as the target. */
function sessionOf(goal: Goal, done: boolean, amount = goal.session): Pick<Item, 'amount' | 'target'> {
  if (!done) return { amount: undefined, target: `${goal.session} ${goal.unit}` }
  const did = Number.isFinite(amount) && amount > 0 ? amount : goal.session
  return { amount: did, target: `${did} ${goal.unit}` }
}

/** Sets how many times a cantrip was cast today. */
function castTimes(state: GameState, cantripId: string, change: (times: number) => number, now: number): GameState {
  const day = getDay(state, state.today)
  const cantrips = day.cantrips.map((c) => {
    if (c.cantripId !== cantripId) return c
    const before = timesCast(c)
    const times = Math.max(0, change(before))
    // Taking one back leaves the time of the first.
    const when = before > 0 && times > 0 ? {} : stamp(times > 0, now)
    return { ...c, ...when, times: times > 1 ? times : undefined }
  })
  return putDay(state, { ...day, cantrips })
}

function mapItems(state: GameState, date: string, itemId: string, fn: (i: Item) => Item | null): GameState {
  const day = getDay(state, date)
  const items = day.items.flatMap((i) => {
    if (i.id !== itemId) return [i]
    const next = fn(i)
    return next ? [next] : []
  })
  return putDay(state, { ...day, items })
}

const patchSpell = (state: GameState, id: string, patch: Partial<Spell>): GameState => ({
  ...state,
  spells: state.spells.map((s) => (s.id === id ? { ...s, ...patch } : s)),
})

/** Files the old tiers when a spell's own tiers change. Past occurrences keep their own copy of the target. */
function keepLadder(before: Spell, after: Spell, today: string): Spell {
  const tiers = after.tiers?.length ? after.tiers.slice(0, MAX_TIERS) : null
  if (JSON.stringify(tiers) === JSON.stringify(before.tiers)) return { ...after, tiers }
  return {
    ...after,
    tiers,
    pastTiers: before.tiers ? [...before.pastTiers, { tiers: before.tiers, until: today }] : before.pastTiers,
    target: Math.min(after.target, tiers?.length ?? 1),
    declinedTarget: 0,
  }
}

/** Puts a cantrip on the player's list, where it stays whether it is on or off. */
const keepCantrip = (state: GameState, id: string): GameState =>
  state.savedCantrips.includes(id) ? state : { ...state, savedCantrips: [...state.savedCantrips, id] }

/** Adds a cantrip the player wrote, or renames it, along with what is still to do today. What was done keeps the name it had. */
function writeCantrip(state: GameState, id: string, name: string, limit: number): GameState {
  if (!name || cantripById(id) || state.spells.some((s) => s.id === id)) return state
  const known = state.writtenCantrips.some((c) => c.id === id)
  const writtenCantrips = known
    ? state.writtenCantrips.map((c) => (c.id === id ? { id, name } : c))
    : [...state.writtenCantrips, { id, name }]
  const day = getDay(state, state.today)
  const cantrips = day.cantrips.map((c) => (c.cantripId === id && !c.done ? { ...c, name } : c))
  return apply(keepCantrip(putDay({ ...state, writtenCantrips }, { ...day, cantrips }), id), { type: 'setCastLimit', cantripId: id, limit })
}

/** Deletes a cantrip the player wrote, wherever it is listed. The history has its own copy of the name. */
function forgetWritten(state: GameState, id: string): GameState {
  if (!state.writtenCantrips.some((c) => c.id === id)) return state
  const without = (list: Collection[]) => list.map((c) => ({ ...c, members: c.members.filter((m) => m.id !== id) }))
  return {
    ...state,
    writtenCantrips: state.writtenCantrips.filter((c) => c.id !== id),
    combinations: without(state.combinations),
    books: without(state.books),
  }
}

/** Adds a known cantrip if there is room, starting today unless today is already taken. */
function enroll(
  state: GameState,
  cantripId: string,
  { option = null, notToday = false }: { option?: string | null; notToday?: boolean },
): GameState {
  const tomorrow = addDays(state.today, 1)
  const current = state.cantrips.find((e) => e.cantripId === cantripId)
  if (current?.endsOn === null) return state
  const limit = cantripLimit(state, hasLearned(state, [...knownCantrips(state).map((e) => e.cantripId), cantripId]))
  if (knownCantrips(state).length >= limit) return state
  if (findCantrip(state, cantripId)) state = keepCantrip(state, cantripId)
  if (current && current.endsOn === tomorrow) {
    const cantrips = state.cantrips.map((e) => (e === current ? { ...e, endsOn: null } : e))
    return refreshToday({ ...state, cantrips })
  }
  // A place freed by a finished cantrip opens tomorrow.
  const occupied = state.cantrips.filter((e) => e.endsOn === null || e.endsOn > state.today).length
  const startsOn = notToday || occupied >= limit ? tomorrow : state.today
  const cantrips = [
    ...state.cantrips.filter((e) => e.cantripId !== cantripId),
    { cantripId, option, startsOn, endsOn: null },
  ]
  return refreshToday({ ...state, cantrips })
}

/** Turns a mastered spell into a cantrip. The spell itself stays, so this can be undone. */
function learn(state: GameState, spellId: string, minimum: string, replace?: string): GameState {
  const spell = state.spells.find((s) => s.id === spellId)
  if (!abilityOn(state, 'mastery') || !spell || !minimum || !isEligible(state, spell)) return state
  const roomy = replace ? apply(state, { type: 'unenroll', cantripId: replace, keep: true }) : state
  if (knownCantrips(roomy).length >= cantripLimit(roomy, true)) return state

  // If today was already cast as a spell, today stays a spell and the cantrip starts tomorrow.
  const today = getDay(roomy, roomy.today)
  const castToday =
    today.items.some((i) => i.spellId === spellId && i.done) || today.extras.some((x) => x.spellId === spellId)
  const learned = patchSpell(roomy, spellId, {
    learned: { minimum, on: roomy.today },
    eligibleOn: spell.eligibleOn ?? roomy.today,
    askAfter: null,
  })
  // It starts as once a day, whatever was chosen if it was a cantrip before.
  const next = enroll({ ...learned, castLimits: { ...learned.castLimits, [spellId]: 1 } }, spellId, { notToday: castToday })

  // It leaves the days it is a cantrip on. Before that, it keeps the slot it has.
  const startsOn = next.cantrips.find((e) => e.cantripId === spellId)!.startsOn
  const days = { ...next.days }
  for (const day of Object.values(next.days)) {
    if (day.date >= startsOn) days[day.date] = { ...day, items: day.items.filter((i) => i.spellId !== spellId) }
  }
  return { ...next, days }
}

export function reducer(state: GameState, action: Action): GameState {
  const settled = settle(noteIntro(state, apply(state, action), action))
  const next = action.type === 'replaceState' ? settled : pay(state, noteFinished(noteAhead(state, settled), action))
  // Casting, removing, moving or a new day all end concentration.
  return next.concentration && !concentratingOn(next) ? { ...next, concentration: null } : next
}

/** Adds an earned spell and prepares it for tomorrow, in place of the easier one if that is there. */
function moveUp(state: GameState, catalogId: string): { state: GameState; place: 'swap' | 'free' | 'full' | 'rest' } {
  let added = apply(state, { type: 'addFromBook', catalogId })
  const spell = added.spells.find((s) => s.catalogId === catalogId && !s.archived)
  if (!spell) return { state, place: 'full' }
  const date = addDays(state.today, 1)
  const below = HIGHER.find((e) => e.id === catalogId)?.needs.spell
  // A repeat moves to the harder one, or the easier one would come back the day after.
  const repeats = added.spells.find((s) => s.catalogId === below && !s.archived && s.repeat.length > 0)
  if (repeats) added = patchSpell(patchSpell(added, spell.id, { repeat: repeats.repeat }), repeats.id, { repeat: [] })
  // So does a month of it.
  const easy = added.spells.find((s) => s.catalogId === below && !s.archived)
  if (easy) added = moveRunUp(added, easy.id, spell.id)
  /** Puts it where the easier one was. When to do it comes along, and whether a repeat put it there. */
  const swapIn = (s: GameState): GameState => {
    const easier = getDay(s, date).items.find((i) => s.spells.some((x) => x.id === i.spellId && x.catalogId === below))
    const swapped = easier ? apply(s, { type: 'swap', date, itemId: easier.id, spellId: spell.id }) : s
    if (!easier || swapped === s) return s
    const items = getDay(swapped, date).items.map((i) => (i.spellId === spell.id ? { ...i, cue: i.cue || easier.cue, repeat: easier.repeat, runId: easier.runId } : i))
    return putDay(swapped, { ...getDay(swapped, date), items })
  }
  // Nothing is put on a rest day, but the swap is there if the rest is undone.
  if (getDay(added, date).rest) return { state: onPlan(added, date, swapIn), place: 'rest' }
  const swapped = swapIn(added)
  if (swapped !== added) return { state: swapped, place: 'swap' }
  const next = prepare(added, date, spell.id)
  return { state: next, place: next === added ? 'full' : 'free' }
}

/** Where moving up would put the harder spell tomorrow, so the prompt can say so first. */
export const moveUpPlace = (state: GameState, catalogId: string) => moveUp(state, catalogId).place

/** For testing. Fills earlier days with a starter spell until its next tier is earned. */
function earnNextTier(state: GameState): GameState {
  const untouched = (id: string) => !isEarned(state, id) && !state.spells.some((s) => s.catalogId === id)
  const next = HIGHER.find((e) => untouched(e.id) && isAdded(state, e.needs.spell)) ?? HIGHER.find((e) => untouched(e.id) && tierOf(e.id) === 2)
  if (!next) return state
  let s = apply(state, { type: 'addFromBook', catalogId: next.needs.spell })
  const spell = s.spells.find((x) => x.catalogId === next.needs.spell && !x.archived)
  if (!spell) return state
  // The days it fills in were never paid for, so the XP log starts after them.
  s = { ...s, xpFrom: s.today }
  for (let back = 1; daysTowards(s, next) < next.needs.times; back++) {
    const day = getDay(s, addDays(s.today, -back))
    if (day.items.some((i) => i.spellId === spell.id)) continue
    const item: Item = { id: newId(), spellId: spell.id, name: spell.name, cue: '', target: null, tier: null, ward: spell.ward || undefined, done: true, doneAt: null }
    s = putDay(s, { ...day, items: [...day.items, item] })
  }
  return s
}

function apply(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'tick': {
      const next = recogniseBooks(rollOver(state, action.now))
      return JSON.stringify(next) === JSON.stringify(state) ? state : next
    }

    case 'finishSetup':
      return offerIntro({ ...state, onboarded: true })

    // Only noted by the intro, if it is waiting for it.
    case 'look':
      return state

    case 'addSpell': {
      const name = action.spell.name.trim()
      if (!name) return state
      const spell = makeSpell({ ...action.spell, name, ...(action.id ? { id: action.id } : {}) })
      let next = refreshToday({ ...state, spells: matchWards([...state.spells, spell]) })
      if (action.prepare) next = prepare(next, action.prepare, spell.id)
      return next
    }

    case 'addFromBook': {
      if (action.prepare && action.replace) {
        const added = apply(state, { type: 'addFromBook', catalogId: action.catalogId })
        const spell = added.spells.find((s) => s.catalogId === action.catalogId && !s.archived)
        return spell ? apply(added, { type: 'swap', date: action.prepare, itemId: action.replace, spellId: spell.id }) : state
      }
      const had = putAway(state, action.catalogId)
      if (had && !isAdded(state, action.catalogId)) {
        const back = apply(state, { type: 'updateSpell', id: had.id, patch: { archived: false } })
        return action.prepare ? prepare(back, action.prepare, had.id) : back
      }
      const entry = [...openSpells(state), ...VARIATIONS, ...TREE.filter((e) => isEarned(state, e.id))].find((s) => s.id === action.catalogId)
      if (!entry) return state
      const existing = state.spells.find((s) => s.catalogId === entry.id && !s.archived)
      if (existing) return action.prepare ? prepare(state, action.prepare, existing.id) : state
      return apply(answerTier(state, entry.id), {
        type: 'addSpell',
        prepare: action.prepare,
        spell: {
          name: entry.name,
          notes: entry.finish ?? '',
          catalogId: entry.id,
          ward: isWard(entry.id),
        },
      })
    }

    case 'moveUp':
      return moveUp(state, action.catalogId).state

    case 'sayReady': {
      const opened = sayReady(state, action.catalogId)
      return opened === state ? state : apply(opened, { type: 'addFromBook', catalogId: action.catalogId })
    }

    case 'declineTier':
      return answerTier(state, action.catalogId)

    case 'openBook':
      return openBook(state, action.bookId)

    case 'updateSpell': {
      const spells = matchWards(
        state.spells.map((s) => (s.id === action.id ? keepLadder(s, { ...s, ...action.patch, id: s.id }, state.today) : s)),
      )
      const spell = spells.find((s) => s.id === action.id)
      if (!spell) return state
      if (spell.learned && spell.archived) {
        return apply(apply(state, { type: 'unenroll', cantripId: spell.id }), action)
      }
      // Only today and later follow an edit. The past stays as it was.
      const days = { ...state.days }
      for (const day of Object.values(state.days)) {
        if (day.date < state.today) continue
        days[day.date] = {
          ...day,
          items: day.items
            .filter((i) => i.spellId !== spell.id || i.done || !spell.archived)
            .map((i) => (i.spellId === spell.id && !i.done ? followSpell(i, spell) : i)),
          cantrips: day.cantrips.map((c) => (c.cantripId === spell.id && !c.done ? { ...c, name: spell.name } : c)),
        }
      }
      return refreshToday({ ...state, spells, days })
    }

    case 'deleteSpell': {
      if (state.spells.some((s) => s.id === action.id && s.learned)) {
        return apply(apply(state, { type: 'unenroll', cantripId: action.id }), action)
      }
      const days = { ...state.days }
      for (const day of Object.values(state.days)) {
        if (day.date < state.today) continue
        days[day.date] = {
          ...day,
          items: day.items.filter((i) => i.spellId !== action.id || i.done),
        }
      }
      return { ...state, days, spells: state.spells.filter((s) => s.id !== action.id) }
    }

    case 'prepareAll':
      return action.spellIds.reduce((s, id) => prepare(s, action.date, id), state)

    case 'carryOver': {
      const from = lastSpells(state, action.date)?.from
      if (!from) return state
      return action.spellIds.reduce((s, id) => {
        const next = prepare(s, action.date, id)
        const before = getDay(state, from).items.find((i) => i.spellId === id)
        const item = getDay(next, action.date).items.find((i) => i.spellId === id)
        // When to do it comes along. How much goes back to the spell's own amount.
        return next === s || !before || !item ? next : mapItems(next, action.date, item.id, (i) => ({ ...i, cue: before.cue }))
      }, state)
    }

    case 'prepare':
      return prepare(state, action.date, action.spellId)

    case 'setRepeat':
      return setRepeat(state, action.spellId, action.weekdays)

    case 'unprepare':
      if (action.date < state.today) return state
      return mapItems(state, action.date, action.itemId, (i) => (i.done ? i : null))

    case 'swap': {
      const place = getDay(state, action.date).items.findIndex((i) => i.id === action.itemId)
      if (getDay(state, action.date).items[place]?.done !== false) return state
      const removed = mapItems(state, action.date, action.itemId, () => null)
      const next = prepare(removed, action.date, action.spellId)
      if (next === removed) return state
      // The new spell goes where the old one was, so nothing else moves.
      const day = getDay(next, action.date)
      const items = day.items.slice(0, -1)
      items.splice(place, 0, day.items[day.items.length - 1])
      return putDay(next, { ...day, items })
    }

    case 'setCue':
      return mapItems(state, action.date, action.itemId, (i) => ({ ...i, cue: action.cue }))

    case 'tickItem':
      return mapItems(state, action.date, action.itemId, (i) => ({
        ...i,
        checklist: i.checklist?.map((t, n) => (n === action.index ? { ...t, done: !t.done } : t)),
      }))

    case 'resize': {
      const item = getDay(state, action.date).items.find((i) => i.id === action.itemId)
      const spell = state.spells.find((s) => s.id === item?.spellId)
      if (!item || item.done || !spell || !tiersOf(state, spell)[action.tier - 1]) return state
      return mapItems(state, action.date, item.id, (i) => ({
        ...i,
        tier: action.tier,
        target: targetLabel(state, spell, action.tier),
      }))
    }

    case 'reschedule': {
      const found = getDay(state, state.today).items.find((i) => i.id === action.itemId)
      if (!found || found.done || action.to <= state.today) return state
      // Moving it is a choice, so from here on the player put it there.
      const { repeat: _, ...item } = found
      const removed = mapItems(state, state.today, item.id, () => null)
      const day = getDay(removed, action.to)
      if (day.items.some((i) => i.spellId === item.spellId)) return removed
      if (freeSlots(removed, action.to) > 0) return putDay(removed, { ...day, items: [...day.items, item] })
      // With no room there, it stays on today unless something makes way for it.
      if (!canSwap(state, action.to) || !day.items.some((i) => i.id === action.replace && !i.done)) return state
      return mapItems(removed, action.to, action.replace!, () => item)
    }

    case 'setRest':
      return setRest(state, action.date, action.on)

    case 'toggleItem': {
      const item = getDay(state, state.today).items.find((i) => i.id === action.itemId)
      if (!item) return state
      const done = !item.done
      const spell = state.spells.find((s) => s.id === item.spellId)
      const goal = spell?.goal
      const session = goal ? sessionOf(goal, done, action.amount) : {}
      // Casting meets a due date. One session doesn't finish a multi-day spell, so its date stays.
      const met = done && !goal ? (spell?.due ?? undefined) : undefined
      const cast = mapItems(state, state.today, item.id, (i) => ({
        ...i,
        ...session,
        due: met,
        xp: done ? xpToCast(state, i) : undefined,
        cheer: undefined,
        ...stamp(done, action.now ?? Date.now()),
      }))
      const cheer = done ? cheerFor(cast, item) : undefined
      const next = followCast(cheer ? mapItems(cast, state.today, item.id, (i) => ({ ...i, cheer })) : cast, item)
      if (met) return patchSpell(next, item.spellId, { due: null })
      return !done && item.due && !spell?.due ? patchSpell(next, item.spellId, { due: item.due }) : next
    }

    case 'holdLate': {
      if (!wardsToMark(state).some((i) => i.id === action.itemId)) return state
      return mapItems(state, addDays(state.today, -1), action.itemId, (i) => ({
        ...i,
        late: !i.done || undefined,
        xp: i.done ? undefined : xpToCast(state, i),
        ...stamp(!i.done, action.now ?? Date.now()),
      }))
    }

    case 'closeWard':
      return mapItems(state, addDays(state.today, -1), action.itemId, (i) => (i.ward ? { ...i, closed: true } : i))

    case 'toggleCantrip': {
      const limit = castLimit(state, action.cantripId)
      return castTimes(state, action.cantripId, (n) => (limit > 1 ? Math.max(n, Math.min(n + 1, limit)) : n === 0 ? 1 : n - 1), action.now ?? Date.now())
    }

    case 'uncastCantrip':
      return castTimes(state, action.cantripId, (n) => n - 1, Date.now())

    case 'setCastLimit': {
      const limit = Math.min(HIGHEST_LIMIT, Math.max(1, Math.round(action.limit)))
      return { ...state, castLimits: { ...state.castLimits, [action.cantripId]: limit } }
    }

    case 'enroll': {
      const entry = findCantrip(state, action.cantripId)
      if (!entry && !state.spells.some((s) => s.id === action.cantripId && s.learned)) return state
      const before = state.cantrips.find((e) => e.cantripId === action.cantripId)?.option
      return enroll(state, action.cantripId, { option: action.option ?? before ?? entry?.options?.[0] ?? null })
    }

    case 'saveCantrip': {
      if (!findCantrip(state, action.cantripId)) return state
      if (action.on) return keepCantrip(state, action.cantripId)
      return forgetWritten(
        {
          ...apply(state, { type: 'unenroll', cantripId: action.cantripId }),
          savedCantrips: state.savedCantrips.filter((id) => id !== action.cantripId),
        },
        action.cantripId,
      )
    }

    case 'writeCantrip':
      return writeCantrip(state, action.cantripId, action.name.trim(), action.limit)

    case 'answerMastery': {
      const askAfter = addDays(state.today, ASK_AGAIN[action.answer])
      return patchSpell(state, action.spellId, { askAfter })
    }

    case 'saveMastery': {
      const spell = state.spells.find((s) => s.id === action.spellId)
      if (!spell || !isEligible(state, spell)) return state
      return patchSpell(state, spell.id, { eligibleOn: spell.eligibleOn ?? state.today })
    }

    case 'learnCantrip':
      return learn(state, action.spellId, action.minimum.trim(), action.replace)

    case 'unenroll': {
      const day = getDay(state, state.today)
      const finished = day.cantrips.some((c) => c.cantripId === action.cantripId && c.done)
      const endsOn = finished ? addDays(state.today, 1) : state.today
      const cantrips = state.cantrips.map((e) =>
        e.cantripId === action.cantripId && e.endsOn === null ? { ...e, endsOn } : e,
      )
      const records = day.cantrips.filter((c) => c.cantripId !== action.cantripId || c.done)
      // A learned cantrip goes back to being a spell, with everything it had.
      const spells = state.spells.map((s) =>
        s.id === action.cantripId && s.learned && !action.keep ? { ...s, learned: null, askAfter: addDays(state.today, ASK_AGAIN.keep) } : s,
      )
      return refreshToday(putDay({ ...state, spells, cantrips }, { ...day, cantrips: records }))
    }

    case 'concentrate': {
      if (state.concentration?.itemId === action.itemId) return state
      return { ...state, concentration: { itemId: action.itemId, timer: null } }
    }

    case 'stopConcentrating':
      return { ...state, concentration: null }

    case 'runTimer': {
      const current = state.concentration
      if (!current || (current.timer && current.timer.runningSince !== null)) return state
      const timer = { elapsed: current.timer?.elapsed ?? 0, runningSince: action.now }
      return { ...state, concentration: { ...current, timer } }
    }

    case 'pauseTimer': {
      const current = state.concentration
      if (!current?.timer || current.timer.runningSince === null) return state
      const timer = { elapsed: timerElapsed(state, action.now), runningSince: null }
      return { ...state, concentration: { ...current, timer } }
    }

    case 'setAbility': {
      const ability = ABILITIES.find((a) => a.id === action.id)
      if (!ability || ability.level > state.level) return state
      return { ...state, abilities: { ...state.abilities, [action.id]: action.on ? 'on' : 'off' } }
    }

    case 'setLimit':
      return { ...state, preferredLimit: action.limit }

    case 'setReduceMotion':
      return { ...state, settings: { ...state.settings, reduceMotion: action.value } }
    case 'setVibrate':
      return { ...state, settings: { ...state.settings, vibrate: action.value } }
    case 'setSound':
      return { ...state, settings: { ...state.settings, sound: action.value } }
    case 'setSouthern':
      return { ...state, settings: { ...state.settings, southern: action.value } }
    case 'setHoldToCast':
      return { ...state, settings: { ...state.settings, holdToCast: action.value } }
    case 'setFoldCantrips':
      return { ...state, settings: { ...state.settings, foldCantrips: action.value } }
    case 'setFrame':
      return { ...state, settings: { ...state.settings, frame: action.frame } }

    case 'claimLevel':
      return levelReady(state) ? setLevel(state, state.level + 1) : state

    case 'debugLevelUp':
      return reachXp(state, Math.max(state.xp, levelInfo(levelForXp(state.xp) + 1).xp))

    case 'debugSetLevel':
      return jumpToLevel(state, action.level)

    case 'acceptIntro':
      return state.quests.some((q) => q.id === INTRO_ID) ? state : applyMessage(startIntro(state), { type: 'closeMessage', id: ROPES })

    case 'debugIntro':
      return offerIntro({ ...state, quests: state.quests.filter((q) => q.id !== INTRO_ID), messages: state.messages.filter((m) => !(m.id in TIPS)) })

    case 'debugEarnTier':
      return earnNextTier(state)

    case 'debugNextDay': {
      const debugDays = daysBetween(dayKey(action.now), state.today) + 1
      return apply({ ...state, debugDays }, { type: 'tick', now: action.now })
    }

    case 'closeMilestone':
      return keepMilestone(closeMilestone(state, action.milestone), action.milestone)

    case 'noteTip':
    case 'closeMessage':
    case 'readNews':
      return applyMessage(state, action)

    case 'replaceState':
      return action.state

    case 'takeSideQuest':
    case 'toggleSideQuest':
    case 'dropSideQuest':
      return applySideQuest(state, action)

    case 'saveQuest':
    case 'toggleTask':
    case 'finishQuest':
    case 'setAside':
    case 'deleteQuest':
      return applyQuest(state, action)

    case 'startRun': {
      const campaign = readyCampaign(action.campaignId)
      if (campaign?.kind !== 'month' || !campaign.catalogId) return applyCampaign(state, action)
      const added = apply(state, { type: 'addFromBook', catalogId: campaign.catalogId })
      const spell = added.spells.find((s) => s.catalogId === campaign.catalogId && isOpen(s))
      const next = spell ? applyCampaign(added, { ...action, spellId: spell.id }) : added
      return next === added ? state : next
    }

    case 'prepareRun':
    case 'skipStep':
    case 'endRun':
      return applyCampaign(state, action)

    default:
      return applyLongTerm(state, action)
  }
}
