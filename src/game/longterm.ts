import { abilityOn } from './abilities'
import { CHALLENGES, challengeById } from './challenges'
import { FINISH_DAYS, XP } from './config'
import { addDays, weekday } from './date'
import { interestById } from './interests'
import { ownedBooks } from './books'
import { isMastered } from './mastery'
import { practiceDates } from './practice'
import { runDates, runOver } from './campaigns'
import { questDates } from './quests'
import { isOpen, newId } from './state'
import { settleTiers, tiersAbove } from './tiers'
import type {
  Accomplishment, Campaign, ChallengeRun, Collection, GameState, InterestId, Milestone, Signature, Spell,
} from './types'

/* Things that build up over weeks and months. Progress is worked out from the
   history. Only finishing something is stored, so it lasts. */

export type LongTermAction =
  | { type: 'finishGoal'; spellId: string }
  | { type: 'setInterest'; interest: InterestId | null }
  | { type: 'saveCollection'; list: 'combinations' | 'books'; collection: Collection }
  | { type: 'deleteCollection'; list: 'combinations' | 'books'; id: string }
  | { type: 'startChallenge'; challengeId: string; spellId?: string }
  | { type: 'leaveChallenge'; id: string }
  | { type: 'setSignature'; signature: Signature | null }
  | { type: 'saveCampaign'; campaign: Campaign }
  | { type: 'deleteCampaign'; id: string }

/* -------------------------------------------------------------- progress */

/** Where a multi-day spell stands, in its own unit. */
export function goalProgress(state: GameState, spell: Spell): number {
  if (!spell.goal) return 0
  let sum = spell.goal.start
  for (const day of Object.values(state.days))
    for (const i of day.items) if (i.spellId === spell.id && i.done) sum += i.amount ?? 0
  return Math.round(sum * 100) / 100
}

export const goalReached = (state: GameState, spell: Spell) =>
  spell.goal !== null && goalProgress(state, spell) >= spell.goal.total

/** Completions of any of these activities since a date. One activity counts once a day. */
const completions = (state: GameState, ids: string[], since: string) =>
  ids.flatMap((id) => practiceDates(state, id)).filter((date) => date >= since)

export function challengeProgress(state: GameState, run: ChallengeRun): number {
  const challenge = challengeById(run.challengeId)
  if (!challenge) return 0
  const interest = challenge.interest ? interestById(challenge.interest) : null
  const themed = interest
    ? [...interest.related.flatMap((id) => [id, ...tiersAbove(id)]), ...interest.variations.map((v) => v.id)]
    : []
  const ids = run.spellId
    ? [run.spellId]
    : state.spells.filter((s) => s.catalogId !== null && themed.includes(s.catalogId)).map((s) => s.id)
  const dates = completions(state, ids, run.startedOn)
  const count = challenge.count === 'weeks' ? new Set(dates.map((d) => addDays(d, -weekday(d)))).size : dates.length
  return Math.min(count, challenge.milestones[challenge.milestones.length - 1])
}

export const milestoneProgress = (state: GameState, campaign: Campaign, milestone: Milestone) =>
  Math.min(milestone.needed, completions(state, milestone.spellIds, campaign.startedOn).length)

/** The one spell each campaign suggests next: the first not yet done in its current milestone. */
export function nextSteps(state: GameState): string[] {
  if (!abilityOn(state, 'campaigns')) return []
  return state.campaigns.flatMap((campaign) => {
    const current = campaign.milestones.find((m) => !m.doneOn)
    const open = (current?.spellIds ?? [])
      .flatMap((id) => state.spells.find((s) => s.id === id) ?? [])
      .filter(isOpen)
    // When every spell has had a turn and the milestone needs more, it starts over.
    const next = open.find((s) => completions(state, [s.id], campaign.startedOn).length === 0) ?? open[0]
    return next ? [next.id] : []
  })
}

export interface BookMastery {
  mastered: number
  total: number
}

export function collectionMastery(state: GameState, book: Collection): BookMastery {
  return {
    mastered: book.members.filter((m) => isMastered(state, m.id)).length,
    total: book.members.length,
  }
}

/** A starter book's spells count through the player's own copies of them. */
export function starterMastery(state: GameState, bookId: string): BookMastery {
  const book = ownedBooks(state).find((b) => b.id === bookId)
  if (!book) return { mastered: 0, total: 0 }
  const spells = book.spells.filter((e) => state.spells.some((s) => s.catalogId === e.id && isMastered(state, s.id))).length
  return { mastered: spells, total: book.spells.length }
}

/* ------------------------------------------------------------- finishing */

/** What only gives XP for finishing once enough days went into it. */
const NEEDS_DAYS: Accomplishment['kind'][] = ['goal', 'campaign', 'quest', 'run']

const accomplish = (
  state: GameState,
  kind: Accomplishment['kind'],
  sourceId: string,
  name: string,
): GameState => ({
  ...state,
  accomplishments: [...state.accomplishments, { id: newId(), kind, sourceId, name, date: state.today, ...(NEEDS_DAYS.includes(kind) ? { xp: 0 } : {}) }],
})

const withdraw = (state: GameState, kind: Accomplishment['kind'], sourceId: string): GameState => ({
  ...state,
  accomplishments: state.accomplishments.filter((a) => a.kind !== kind || a.sourceId !== sourceId),
})

/**
 * What finishing a multi-day spell, a campaign of either kind or a quest gives. It takes a few days of work on it,
 * and each day pays for one finish only, so quick ones can't be finished over and over.
 */
function finishXp(state: GameState, a: Accomplishment): number {
  const campaign = state.campaigns.find((c) => c.id === a.sourceId)
  const dates = a.kind === 'goal'
    ? practiceDates(state, a.sourceId)
    : a.kind !== 'campaign' ? workedOn(state, a)
    : completions(state, (campaign?.milestones ?? []).flatMap((m) => m.spellIds), campaign?.startedOn ?? state.today)
  const paid = state.accomplishments
    .filter((x) => x.id !== a.id && x.kind === a.kind && x.xp !== 0 && (a.kind !== 'goal' || x.sourceId === a.sourceId))
  // These often overlap, so only the days a paid one was worked on are used up, not every day before it.
  if (a.kind === 'quest' || a.kind === 'run') {
    const used = new Set(paid.flatMap((x) => workedOn(state, x)))
    return dates.filter((d) => !used.has(d)).length >= FINISH_DAYS ? XP.finish : 0
  }
  return new Set(dates.filter((d) => paid.every((x) => d > x.date))).size >= FINISH_DAYS ? XP.finish : 0
}

/** The days a quest or a ready-made campaign was worked on. */
function workedOn(state: GameState, a: Accomplishment): string[] {
  if (a.kind === 'quest') return questDates(state, a.sourceId)
  const run = state.runs.find((r) => r.id === a.sourceId)
  return run ? runDates(state, run) : []
}

/** Works out again what was finished today, since casting or undoing can still change it. */
function settleFinishes(state: GameState): GameState {
  const next = settleOnce(state)
  // One that no longer pays can free its days for another.
  return next === state ? state : settleFinishes(next)
}

const settleOnce = (state: GameState): GameState =>
  state.accomplishments.reduce((s, a) => {
    if (a.date !== s.today || a.xp === undefined) return s
    const xp = finishXp(s, a)
    // A campaign or quest deleted since keeps what it gave.
    const gone = (a.kind === 'campaign' && !s.campaigns.some((c) => c.id === a.sourceId)) || (a.kind === 'quest' && !s.quests.some((q) => q.id === a.sourceId))
    if (xp === a.xp || gone) return s
    return { ...s, accomplishments: s.accomplishments.map((x) => (x.id === a.id ? { ...x, xp } : x)) }
  }, state)

/** Whether something is finished now. Only today's finish can be undone, by undoing the cast behind it. */
const finished = (state: GameState, doneOn: string | null, reached: boolean) =>
  doneOn && doneOn < state.today ? doneOn : reached ? (doneOn ?? state.today) : null

/** Brings finish dates and accomplishments in step with the history. Runs after every action. */
export function settle(state: GameState): GameState {
  let next = settleTiers(state)

  for (const spell of state.spells) {
    if (spell.goal?.finishedOn !== state.today || goalReached(state, spell)) continue
    const spells = next.spells.map((s) => (s.id === spell.id && s.goal ? { ...s, goal: { ...s.goal, finishedOn: null } } : s))
    next = withdraw({ ...next, spells }, 'goal', spell.id)
  }

  for (const run of state.challenges) {
    const challenge = challengeById(run.challengeId)
    if (!challenge || (run.doneOn && run.doneOn < state.today)) continue
    const last = challenge.milestones[challenge.milestones.length - 1]
    const doneOn = finished(state, run.doneOn, challengeProgress(state, run) >= last)
    if (doneOn === run.doneOn) continue
    next = { ...next, challenges: next.challenges.map((r) => (r.id === run.id ? { ...r, doneOn } : r)) }
    next = doneOn ? accomplish(next, 'challenge', run.id, challengeName(state, run)) : withdraw(next, 'challenge', run.id)
  }

  for (const campaign of state.campaigns) {
    if (campaign.doneOn && campaign.doneOn < state.today) continue
    const milestones = campaign.milestones.map((m) => {
      const doneOn = finished(state, m.doneOn, m.byHand || milestoneProgress(state, campaign, m) >= m.needed)
      return doneOn === m.doneOn ? m : { ...m, doneOn }
    })
    const doneOn = finished(state, campaign.doneOn, milestones.length > 0 && milestones.every((m) => m.doneOn))
    if (doneOn === campaign.doneOn && milestones.every((m, i) => m === campaign.milestones[i])) continue
    next = {
      ...next,
      campaigns: next.campaigns.map((c) => (c.id === campaign.id ? { ...c, milestones, doneOn } : c)),
    }
    if (doneOn && !campaign.doneOn) next = accomplish(next, 'campaign', campaign.id, campaign.name)
    if (!doneOn && campaign.doneOn) next = withdraw(next, 'campaign', campaign.id)
  }

  for (const quest of state.quests) {
    const noted = state.accomplishments.some((a) => a.kind === 'quest' && a.sourceId === quest.id)
    if (noted === (quest.doneOn !== null)) continue
    next = quest.doneOn ? accomplish(next, 'quest', quest.id, quest.name) : withdraw(next, 'quest', quest.id)
  }

  for (const run of state.runs) {
    if (run.leftOn || (run.doneOn && run.doneOn < state.today)) continue
    const doneOn = finished(state, run.doneOn, runOver(state, run))
    if (doneOn !== run.doneOn) next = { ...next, runs: next.runs.map((r) => (r.id === run.id ? { ...r, doneOn } : r)) }
    // A month nothing was done in just ends.
    const counts = doneOn !== null && runDates(state, run).length > 0
    const noted = state.accomplishments.some((a) => a.kind === 'run' && a.sourceId === run.id)
    if (counts !== noted) next = counts ? accomplish(next, 'run', run.id, run.name) : withdraw(next, 'run', run.id)
  }

  return settleFinishes(next)
}

export function challengeName(state: GameState, run: ChallengeRun): string {
  const name = challengeById(run.challengeId)?.name ?? 'Challenge'
  const spell = state.spells.find((s) => s.id === run.spellId)
  return spell ? `${name}: ${spell.name}` : name
}

/** A book needs this many activities before mastering it means much. */
export const BOOK_MINIMUM = 3

/** Records any book whose every activity is mastered, once. */
export function recogniseBooks(state: GameState): GameState {
  if (!abilityOn(state, 'campaigns')) return state
  const books = [
    ...ownedBooks(state).map((b) => ({ id: b.id, name: b.name, ...starterMastery(state, b.id) })),
    ...state.books.map((b) => ({ id: b.id, name: b.name, ...collectionMastery(state, b) })),
  ]
  return books
    .filter((b) => b.total >= BOOK_MINIMUM && b.mastered === b.total)
    .filter((b) => !state.accomplishments.some((a) => a.kind === 'book' && a.sourceId === b.id))
    .reduce((s, b) => accomplish(s, 'book', b.id, `Mastered ${b.name}`), state)
}

/* --------------------------------------------------------------- actions */

const upsert = <T extends { id: string }>(list: T[], item: T): T[] =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]

export function applyLongTerm(state: GameState, action: LongTermAction): GameState {
  switch (action.type) {
    case 'finishGoal': {
      const spell = state.spells.find((s) => s.id === action.spellId)
      if (!spell?.goal || spell.goal.finishedOn || !goalReached(state, spell)) return state
      const goal = { ...spell.goal, finishedOn: state.today }
      const spells = state.spells.map((s) => (s.id === spell.id ? { ...s, goal } : s))
      return accomplish({ ...state, spells }, 'goal', spell.id, spell.name)
    }

    case 'setInterest':
      return abilityOn(state, 'interest') ? { ...state, interest: action.interest } : state

    case 'saveCollection': {
      const name = action.collection.name.trim()
      if (!abilityOn(state, action.list) || !name) return state
      return { ...state, [action.list]: upsert(state[action.list], { ...action.collection, name }) }
    }

    case 'deleteCollection':
      return { ...state, [action.list]: state[action.list].filter((c) => c.id !== action.id) }

    case 'startChallenge': {
      const challenge = CHALLENGES.find((c) => c.id === action.challengeId)
      if (!challenge) return state
      if (challenge.interest ? state.interest !== challenge.interest || !abilityOn(state, 'interest') : !abilityOn(state, 'challenges')) return state
      const spellId = challenge.interest ? null : (action.spellId ?? null)
      if (!challenge.interest && !state.spells.some((s) => s.id === spellId)) return state
      if (state.challenges.some((r) => !r.doneOn && r.challengeId === challenge.id && r.spellId === spellId)) return state
      const run = { id: newId(), challengeId: challenge.id, spellId, startedOn: state.today, doneOn: null }
      return { ...state, challenges: [...state.challenges, run] }
    }

    case 'leaveChallenge':
      return { ...state, challenges: state.challenges.filter((r) => r.id !== action.id || r.doneOn) }

    case 'setSignature': {
      if (!abilityOn(state, 'signature')) return state
      if (action.signature && !isMastered(state, action.signature.spellId)) return state
      return { ...state, signature: action.signature }
    }

    case 'saveCampaign': {
      const name = action.campaign.name.trim()
      if (!abilityOn(state, 'campaigns') || !name) return state
      return { ...state, campaigns: upsert(state.campaigns, { ...action.campaign, name }) }
    }

    case 'deleteCampaign':
      return { ...state, campaigns: state.campaigns.filter((c) => c.id !== action.id) }

    default:
      return state
  }
}
