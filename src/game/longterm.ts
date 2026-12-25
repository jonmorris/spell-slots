import { abilityOn } from './abilities'
import { BOOKS } from './catalog'
import { CHALLENGES, challengeById } from './challenges'
import { addDays, weekday } from './date'
import { interestById } from './interests'
import { isMastered } from './mastery'
import { practiceDates } from './practice'
import { newId } from './state'
import type {
  Accomplishment, Campaign, ChallengeRun, Collection, GameState, InterestId, Milestone, Signature, Spell,
} from './types'

/* Things that build up over weeks and months. Progress is worked out from the
   history. Only finishing something is stored, so it lasts. */

export type LongTermAction =
  | { type: 'finishGoal'; spellId: string }
  | { type: 'setInterest'; interest: InterestId | null }
  | { type: 'pencil'; date: string; spellId: string; on: boolean }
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
  const themed = interest ? [...interest.related, ...interest.variations.map((v) => v.id)] : []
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
      .filter((s) => !s.archived && !s.learned && !s.goal?.finishedOn)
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
  const book = BOOKS.find((b) => b.id === bookId)
  if (!book) return { mastered: 0, total: 0 }
  const cantrips = book.cantrips.filter((c) => isMastered(state, c.id)).length
  const spells = book.spells.filter((e) => state.spells.some((s) => s.catalogId === e.id && isMastered(state, s.id))).length
  return { mastered: cantrips + spells, total: book.cantrips.length + book.spells.length }
}

/* ------------------------------------------------------------- finishing */

const accomplish = (
  state: GameState,
  kind: Accomplishment['kind'],
  sourceId: string,
  name: string,
): GameState => ({
  ...state,
  accomplishments: [...state.accomplishments, { id: newId(), kind, sourceId, name, date: state.today }],
})

const withdraw = (state: GameState, kind: Accomplishment['kind'], sourceId: string): GameState => ({
  ...state,
  accomplishments: state.accomplishments.filter((a) => a.kind !== kind || a.sourceId !== sourceId),
})

/** Whether something is finished now. Only today's finish can be undone, by undoing the cast behind it. */
const finished = (state: GameState, doneOn: string | null, reached: boolean) =>
  doneOn && doneOn < state.today ? doneOn : reached ? (doneOn ?? state.today) : null

/** Brings finish dates and accomplishments in step with the history. Runs after every action. */
export function settle(state: GameState): GameState {
  let next = state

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

  return next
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
    ...BOOKS.map((b) => ({ id: b.id, name: b.name, ...starterMastery(state, b.id) })),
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

    case 'pencil': {
      if (!abilityOn(state, 'week') || action.date < state.today) return state
      const others = (state.tentative[action.date] ?? []).filter((id) => id !== action.spellId)
      return {
        ...state,
        tentative: { ...state.tentative, [action.date]: action.on ? [...others, action.spellId] : others },
      }
    }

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
