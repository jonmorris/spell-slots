import { FINISH_DAYS, HIGHEST_LIMIT, MAX_LEVEL, levelInfo } from '../config'
import { CANTRIPS, POINT_BOOKS } from '../catalog'
import { canOpen, openSpells } from '../books'
import { addDays } from '../date'
import { openRuns } from '../campaigns'
import { fromTemplate, openQuests, tasksOf, TEMPLATES } from '../quests'
import { suggestedSideQuest } from '../sidequests'
import { cantripLimit, capacity, castLimit, getDay, initialState, knownCantrips, levelReady, reducer, type Action } from '../state'
import { isEarned, tiersAbove } from '../tiers'
import { isWard } from '../tree'
import type { GameState } from '../types'

/* Plays the real game a day at a time through the real reducer, so a new rule counts
   here as soon as it counts in the app. Nothing here is part of the app. */

export interface Player {
  name: string
  about: string
  /** Spells prepared each day, as far as the slots go. */
  prepares: number
  /** How many of those are cast. */
  casts: number
  /** Casts of each cantrip a day, up to its own limit. */
  cantripCasts: number
  sideQuest?: boolean
  /** Keeps a quest going, doing as many of its tasks as pay beside a side quest, and finishing it as soon as that pays. */
  quests?: boolean
  /** Keeps a ready-made plan going, and starts it again when it is finished. */
  campaigns?: boolean
  /** Prepares for tomorrow the evening before. */
  ahead?: boolean
  /** Which spells go up a tier as soon as they can. */
  moving?: 'all' | 'half' | 'none'
  wards?: boolean
  /** Sets its spells to repeat every day instead of preparing them. */
  repeats?: boolean
  /** Does nothing at all on every day with this number, so 3 is two days on and one off. */
  restsEvery?: number
}

const ALL = 99

export const EVERYTHING: Player = {
  name: 'Does everything',
  about: 'fills every slot, every cantrip three times, a side quest and two quest tasks, a ready-made campaign, prepares for tomorrow',
  prepares: ALL, casts: ALL, cantripCasts: 3, sideQuest: true, quests: true, campaigns: true, ahead: true, moving: 'half',
}
export const TWO_THIRDS: Player = { ...EVERYTHING, name: 'Two days out of three', about: 'does everything, then takes a day off', restsEvery: 3 }
export const LIGHT: Player = {
  name: 'Light days, finished',
  about: 'prepares two spells and casts both, every cantrip once',
  prepares: 2, casts: 2, cantripCasts: 1, ahead: true, moving: 'half',
}
export const OVERCOMMITS: Player = { ...LIGHT, name: 'Takes on too much', about: 'fills every slot but casts only two, every cantrip once', prepares: ALL }
export const CANTRIPS_MOSTLY: Player = {
  name: 'Mostly cantrips', about: 'one spell, every cantrip three times', prepares: 1, casts: 1, cantripCasts: 3, ahead: true, moving: 'half',
}
export const WARDS_MOSTLY: Player = {
  name: 'Mostly wards', about: 'fills every slot with wards and holds them, every cantrip once', prepares: ALL, casts: ALL, cantripCasts: 1, ahead: true, moving: 'half', wards: true,
}
export const ON_REPEAT: Player = { ...LIGHT, name: 'Light days, on repeat', about: 'the same, with both spells set to repeat instead of prepared', ahead: false, repeats: true }
export const PLAYERS = [EVERYTHING, TWO_THIRDS, LIGHT, ON_REPEAT, OVERCOMMITS, CANTRIPS_MOSTLY, WARDS_MOSTLY]

/** Noon, so a clock change can't move the date. */
const noon = (day: number) => new Date(2026, 2, 1 + day, 12).getTime()

export const run = (s: GameState, ...actions: Action[]) => actions.reduce(reducer, s)
export const startAt = (level = 1): GameState => ({ ...initialState(noon(0)), level, seenLevel: level, xp: levelInfo(level).xp })
export const toDay = (s: GameState, day: number) => run(s, { type: 'tick', now: noon(day) })

/** Catalog ids for this many slots, spells with the most tiers above them first. */
function choose(s: GameState, player: Player, count: number): string[] {
  return openSpells(s)
    .filter((e) => isWard(e.id) === Boolean(player.wards))
    .map((e) => [e.id, ...tiersAbove(e.id)])
    .sort((a, b) => b.length - a.length)
    .slice(0, count)
    .map((chain, i) => {
      const moves = player.moving === 'all' || (player.moving === 'half' && i % 2 === 0)
      return moves ? chain.filter((id, n) => n === 0 || isEarned(s, id)).pop()! : chain[0]
    })
}

function plan(s: GameState, player: Player, date: string): GameState {
  // What a campaign put there leaves the other slots to fill.
  if (getDay(s, date).items.some((i) => !i.runId)) return s
  const ids = choose(s, player, Math.min(player.prepares, capacity(s)))
  return run(s, ...ids.map((catalogId): Action => ({ type: 'addFromBook', catalogId, prepare: date })))
}

/** Sets the spells the player would choose to repeat every day, and stops any others. */
function repeatAll(state: GameState, player: Player): GameState {
  const ids = choose(state, player, Math.min(player.prepares, capacity(state)))
  const s = run(state, ...ids.map((catalogId): Action => ({ type: 'addFromBook', catalogId })))
  return run(s, ...s.spells.map((x): Action => ({ type: 'setRepeat', spellId: x.id, weekdays: ids.includes(x.catalogId ?? '') ? [0, 1, 2, 3, 4, 5, 6] : [] })))
}

/** Knows as many cantrips as the level allows, the most repeatable first. */
export function knowCantrips(s: GameState): GameState {
  const known = new Set(knownCantrips(s).map((e) => e.cantripId))
  const spare = CANTRIPS.filter((c) => !known.has(c.id)).sort((a, b) => castLimit(s, b.id) - castLimit(s, a.id))
  return run(s, ...spare.slice(0, cantripLimit(s) - known.size).map((c): Action => ({ type: 'enroll', cantripId: c.id })))
}

export function castCantrips(s: GameState, times: number): GameState {
  const taps = getDay(s, s.today).cantrips.flatMap(({ cantripId }) =>
    Array.from({ length: Math.min(times, castLimit(s, cantripId), HIGHEST_LIMIT) }, (): Action => ({ type: 'toggleCantrip', cantripId })))
  return run(s, ...taps)
}

export const castSpells = (s: GameState, count = ALL): GameState =>
  run(s, ...getDay(s, s.today).items.slice(0, count).map((i): Action => ({ type: 'toggleItem', itemId: i.id })))

/** Two tasks of a quest that takes the fewest days that pay for finishing it. */
function quest(state: GameState): GameState {
  const tasks = Array.from({ length: FINISH_DAYS * 2 }, (_, i) => `Task ${i}`)
  const s = openQuests(state).length > 0 ? state : run(state, { type: 'saveQuest', quest: fromTemplate(TEMPLATES[1], ['Somewhere'], tasks) })
  const [open] = openQuests(s)
  return run(s, ...tasksOf(open).filter((t) => !t.doneOn).slice(0, 2).map((t): Action => ({ type: 'toggleTask', questId: open.id, taskId: t.id })))
}

export function playDay(state: GameState, player: Player, day: number, claims = true): GameState {
  let s = toDay(state, day)
  if (player.restsEvery && day % player.restsEvery === player.restsEvery - 1) return s
  for (const book of claims ? POINT_BOOKS : []) if (canOpen(s, book)) s = run(s, { type: 'openBook', bookId: book.id })
  if (player.campaigns && openRuns(s).length === 0) s = run(s, { type: 'startRun', campaignId: 'calmer-house' })
  s = castSpells(plan(knowCantrips(s), player, s.today), player.casts)
  s = castCantrips(s, player.cantripCasts)
  if (player.sideQuest) s = run(s, { type: 'takeSideQuest', name: suggestedSideQuest(s.today) }, { type: 'toggleSideQuest' })
  if (player.quests) s = quest(s)
  if (player.ahead) s = plan(s, player, addDays(s.today, 1))
  if (player.repeats) s = repeatAll(s, player)
  while (claims && levelReady(s)) s = run(s, { type: 'claimLevel' })
  return s
}

/** The day each level was reached on, from level 1. It stops at the top level or after three years. */
export function daysToLevels(player: Player): number[] {
  const reached = [0]
  let s = startAt()
  for (let day = 0; s.level < MAX_LEVEL && day < 3 * 365; day++) {
    s = playDay(s, player, day)
    while (reached.length < s.level) reached.push(day + 1)
  }
  return reached
}

/** XP from 30 days of playing one way at one level, which isn't claimed past. */
export function monthOf(level: number, play: (s: GameState, day: number) => GameState): number {
  let s = startAt(level)
  const before = s.xp
  for (let day = 0; day < 30; day++) s = play(toDay(s, day), day)
  return s.xp - before
}

/** XP from a month of preparing some spells each day and casting some of them, and nothing else. */
export const monthOfPlans = (level: number, prepares: number, casts: number, more: Partial<Player> = {}): number =>
  monthOf(level, (s, day) => playDay(s, { name: '', about: '', cantripCasts: 0, prepares, casts, ...more }, day, false))
