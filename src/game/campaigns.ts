import { addDays, keyToDate, weekday } from './date'
import { practiceDates } from './practice'
import { freeSlots, getDay, isOpen, newId, onPlan, prepare } from './state'
import type { CampaignRun, GameState, Item } from './types'

/* On trial. A ready-made campaign puts its spells in the player's slots, a day at a time. There
   are two kinds. A plan lays out each day, and the next one waits until this one is done. A month
   holds one ward or spell and counts the days it was done, never the ones it wasn't. The older
   campaigns with milestones, from level 19, are in longterm.ts and have nothing to do with these. */

export interface CampaignStep {
  /** Saves hold it, so it stays the same if the wording or the order changes. */
  id: string
  name: string
}

interface Base {
  id: string
  name: string
  about: string
}
export interface CampaignPlan extends Base {
  kind: 'plan'
  days: CampaignStep[][]
}
export interface CampaignMonth extends Base {
  kind: 'month'
  /** The catalog spell it is for. Without one, the player picks from their own. */
  catalogId?: string
  /** What a certain month of it is known as, by the date it starts on. */
  known?: Record<string, string>
}
export type ReadyCampaign = CampaignPlan | CampaignMonth

const step = (id: string, name: string): CampaignStep => ({ id, name })

/** Drafts, to be changed freely. An id in use stays, because saves hold it. */
export const READY_CAMPAIGNS: ReadyCampaign[] = [
  {
    id: 'dry-month', kind: 'month', name: 'A dry month', catalogId: 'no-alcohol', known: { '01-01': 'Dry January' },
    about: 'One ward each day: no alcohol.',
  },
  {
    id: 'own-month', kind: 'month', name: 'A month of one thing',
    about: 'Pick a ward or spell of yours, and it is prepared each day.',
  },
  {
    id: 'calmer-house', kind: 'plan', name: 'A calmer house',
    about: 'One or two small jobs a day. The next day waits until you’re ready.',
    days: [
      [step('trash', 'Take out all the trash')],
      [step('entry', 'Clear the space by the front door')],
      [step('counters', 'Clear the kitchen counters')],
      [step('sheets', 'Wash the sheets')],
      [step('vacuum', 'Vacuum the living room'), step('drawer', 'Empty and sort a drawer')],
      [step('sink', 'Clean the bathroom sink'), step('mail', 'Sort the mail')],
      [step('windows', 'Open the windows for 10 minutes')],
      [step('fridge', 'Wipe down the fridge'), step('wash', 'Wash and fold some laundry')],
      [step('mirror', 'Clean the mirrors')],
      [step('shower', 'Scrub the shower or bath'), step('towels', 'Put out clean towels')],
      [step('floor', 'Mop the kitchen floor')],
      [step('dust', 'Dust one room'), step('chair', 'Put away the clothes on the chair')],
      [step('give', 'Fill one bag to give away')],
      [step('sit', 'Sit down in your favorite spot and enjoy it')],
    ],
  },
]

export type CampaignAction =
  /** Starts one today, or a month on a later date. `spellId` is for a month of the player's own. */
  | { type: 'startRun'; campaignId: string; spellId?: string; startsOn?: string }
  /** Prepares what is next for today or tomorrow, for when there was no room or it was taken off. */
  | { type: 'prepareRun'; runId: string; date: string }
  /** Leaves out one step that doesn't suit. The last one left can't be, since only Focus finishes anything. */
  | { type: 'skipStep'; runId: string; stepId: string }
  | { type: 'endRun'; runId: string }

/* -------------------------------------------------------------- progress */

export const readyCampaign = (id: string): ReadyCampaign | undefined => READY_CAMPAIGNS.find((c) => c.id === id)

const planDays = (run: CampaignRun): CampaignStep[][] => {
  const campaign = readyCampaign(run.campaignId)
  return campaign?.kind === 'plan' ? campaign.days : []
}

export const isMonth = (run: CampaignRun): boolean => run.spellId !== null

/** The days something was done for it, oldest first. */
export function runDates(state: GameState, run: CampaignRun): string[] {
  if (run.spellId) {
    const dates = new Set([run.spellId, ...run.earlier].flatMap((id) => practiceDates(state, id)))
    return [...dates].filter((d) => d >= run.startsOn && (!run.endsOn || d <= run.endsOn)).sort()
  }
  return Object.values(state.days).filter((d) => d.items.some((i) => i.done && i.step && i.runId === run.id)).map((d) => d.date).sort()
}

const stepsDone = (state: GameState, run: CampaignRun): Set<string> =>
  new Set(Object.values(state.days).flatMap((d) => d.items.flatMap((i) => (i.done && i.step && i.runId === run.id ? [i.step] : []))))

export interface PlanDay {
  /** From 1. */
  day: number
  steps: (CampaignStep & { done: boolean; skipped: boolean })[]
}

/** Every day of a plan and what became of it. Empty for a month. */
export function planOf(state: GameState, run: CampaignRun): PlanDay[] {
  const done = stepsDone(state, run)
  return planDays(run).map((steps, i) => ({
    day: i + 1,
    steps: steps.map((s) => ({ ...s, done: done.has(s.id), skipped: run.skipped.includes(s.id) && !done.has(s.id) })),
  }))
}

const stepsLeft = (day: PlanDay) => day.steps.filter((s) => !s.done && !s.skipped)

/** The day of a plan that is next, or null once nothing is left. */
export const nextDay = (state: GameState, run: CampaignRun): PlanDay | null =>
  planOf(state, run).find((d) => stepsLeft(d).length > 0) ?? null

/** Which day of its plan a step is on. */
export const dayOfStep = (run: CampaignRun, stepId: string): number =>
  planDays(run).findIndex((steps) => steps.some((s) => s.id === stepId)) + 1

/** Why a campaign can't be started now: one like it is under way, or was finished today and can still be undone. */
export function notNow(state: GameState, campaign: ReadyCampaign, spellId?: string): 'under way' | 'finished today' | null {
  if (campaign.kind === 'plan' && state.runs.some((r) => r.campaignId === campaign.id && r.doneOn === state.today && !r.leftOn)) return 'finished today'
  const id = campaign.kind === 'month' && campaign.catalogId ? state.spells.find((s) => s.catalogId === campaign.catalogId && isOpen(s))?.id : spellId
  const same = (r: CampaignRun) => (id && r.spellId === id) || (r.campaignId === campaign.id && !(campaign.kind === 'month' && !campaign.catalogId))
  return openRuns(state).some(same) ? 'under way' : null
}

/** Whether a month still has its spell to prepare. It doesn't once that is archived, deleted or a cantrip. */
export const hasSpell = (state: GameState, run: CampaignRun): boolean => !isMonth(run) || state.spells.some((s) => s.id === run.spellId && isOpen(s))

export const openRuns = (state: GameState): CampaignRun[] => state.runs.filter((r) => !r.doneOn && !r.leftOn)

/** Whether it has come to its end: a plan with nothing left, or a month that is over. */
export const runOver = (state: GameState, run: CampaignRun): boolean =>
  run.spellId ? run.endsOn !== null && run.endsOn < state.today : nextDay(state, run) === null && runDates(state, run).length > 0

/** The last day of a month: the end of a calendar month if it starts on the 1st, or else its 30th day. */
export function monthEnd(startsOn: string): string {
  const d = keyToDate(startsOn)
  return addDays(startsOn, d.getDate() === 1 ? new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - 1 : 29)
}

/** The first of next month, for people who want a whole one. */
export function nextFirst(today: string): string {
  let date = addDays(today, 1)
  while (keyToDate(date).getDate() !== 1) date = addDays(date, 1)
  return date
}

/* -------------------------------------------------------------- the slots */

const patch = (state: GameState, id: string, change: Partial<CampaignRun>): GameState => ({
  ...state,
  runs: state.runs.map((r) => (r.id === id ? { ...r, ...change } : r)),
})

const putItems = (state: GameState, date: string, items: Item[]): GameState => ({
  ...state,
  days: { ...state.days, [date]: { ...getDay(state, date), items } },
})

/** Steps already waiting on today or later, which aren't prepared twice. */
const waiting = (state: GameState, run: CampaignRun): { date: string; item: Item }[] =>
  Object.values(state.days)
    .filter((d) => d.date >= state.today)
    .flatMap((d) => [...d.items, ...(d.rest?.aside ?? [])].filter((i) => i.runId === run.id && !i.done).map((item) => ({ date: d.date, item })))

/** Puts what is next in the free slots of a date. `byItself` is false when the player asked for it. */
function place(state: GameState, run: CampaignRun, date: string, byItself = true): GameState {
  if (run.spellId) {
    if (date < run.startsOn || (run.endsOn && date > run.endsOn)) return state
    const next = prepare(state, date, run.spellId)
    if (next === state) return state
    const mark = { runId: run.id, ...(byItself ? { repeat: true } : {}) }
    return putItems(next, date, getDay(next, date).items.map((i) => (i.spellId === run.spellId ? { ...i, ...mark } : i)))
  }
  const there = new Set(waiting(state, run).map((w) => w.item.step))
  const steps = (nextDay(state, run)?.steps ?? []).filter((s) => !s.done && !s.skipped && !there.has(s.id)).slice(0, freeSlots(state, date))
  if (steps.length === 0) return state
  return putItems(state, date, [
    ...getDay(state, date).items,
    ...steps.map((s): Item => ({
      id: newId(), spellId: `${run.id}:${s.id}`, name: s.name, cue: '', target: null, tier: null, done: false, doneAt: null,
      runId: run.id, step: s.id, ...(byItself ? { repeat: true } : {}),
    })),
  ])
}

/** Fills a date once, so what the player takes off stays off. With no room it is left to try again. */
function fill(state: GameState, runId: string, date: string): GameState {
  const run = openRuns(state).find((r) => r.id === runId)
  if (!run || (run.filledFor && run.filledFor >= date)) return state
  // A plan goes on to its next day once nothing from this one is still waiting.
  if (!run.spellId && waiting(state, run).length > 0) return state
  // The player or a repeat already prepared it, and taking that off counts here too.
  const day = getDay(state, date)
  if (run.spellId && [...day.items, ...(day.rest?.aside ?? [])].some((i) => i.spellId === run.spellId)) return patch(state, runId, { filledFor: date })
  const next = onPlan(state, date, (s) => place(s, run, date))
  const placed = JSON.stringify(next.days[date]) !== JSON.stringify(state.days[date])
  return placed ? patch(next, run.id, { filledFor: date }) : state
}

/** Prepares each open campaign's spells for today and tomorrow, as far as the slots go. */
export const fillRuns = (state: GameState, dates = [state.today, addDays(state.today, 1)]): GameState =>
  openRuns(state).reduce((s, run) => dates.reduce((x, date) => fill(x, run.id, date), s), state)

/** Takes what a campaign prepared off today and later, if it isn't done. */
function clear(state: GameState, run: CampaignRun, which: (item: Item) => boolean = () => true): GameState {
  const goes = (i: Item) => i.runId === run.id && !i.done && which(i)
  const gone = waiting(state, run).filter((w) => which(w.item))
  if (gone.length === 0) return state
  const days = { ...state.days }
  for (const { date } of gone) {
    const day = days[date]
    days[date] = { ...day, items: day.items.filter((i) => !goes(i)), ...(day.rest ? { rest: { aside: day.rest.aside.filter((i) => !goes(i)) } } : {}) }
  }
  return { ...state, days }
}

/** Leaves a date to be filled again, along with any after it. */
const refill = (state: GameState, run: CampaignRun, date: string): GameState =>
  run.filledFor && run.filledFor >= date ? patch(state, run.id, { filledFor: addDays(date, -1) }) : state

/** Moves a month on to a harder version of its spell. The days done with the easier one still count. */
export const moveRunUp = (state: GameState, from: string, to: string): GameState => ({
  ...state,
  runs: state.runs.map((r) => (r.spellId === from && !r.doneOn && !r.leftOn ? { ...r, spellId: to, earlier: [...r.earlier, from] } : r)),
})

/** After a cast, a plan's next day is ready for tomorrow. After an undo it isn't any more. */
export function followCast(state: GameState, item: Item): GameState {
  const run = state.runs.find((r) => r.id === item.runId)
  if (!run || run.spellId || run.leftOn) return state
  const tomorrow = addDays(state.today, 1)
  if (item.done) {
    const day = dayOfStep(run, item.step ?? '')
    const cleared = clear(state, run, (i) => dayOfStep(run, i.step ?? '') > day)
    return cleared === state ? state : refill(cleared, run, tomorrow)
  }
  return fillRuns(state, [tomorrow])
}

/** The day the player could prepare what is next for: today or tomorrow, whichever has room first. Null if it is already waiting. */
export function prepareDate(state: GameState, run: CampaignRun): string | null {
  const dates = [state.today, addDays(state.today, 1)]
  if (!isMonth(run) && waiting(state, run).length > 0) return null
  return dates.find((date) => !getDay(state, date).rest && place(state, run, date, false) !== state) ?? null
}

/** What a prepared item is part of, such as "A calmer house, day 5". */
export function runLabel(state: GameState, item: Item): string | null {
  const run = state.runs.find((r) => r.id === item.runId)
  return !run ? null : item.step ? `${run.name}, day ${dayOfStep(run, item.step)}` : run.name
}

/** What it prepared on a day its spell repeats on anyway stays, as the repeat's. */
function handToRepeat(state: GameState, run: CampaignRun): GameState {
  const repeat = state.spells.find((s) => s.id === run.spellId)?.repeat ?? []
  const hand = (items: Item[]) => items.map((i) => (i.runId === run.id && !i.done ? { ...i, runId: undefined } : i))
  const days = { ...state.days }
  for (const { date } of waiting(state, run)) {
    if (!repeat.includes(weekday(date))) continue
    const day = days[date]
    days[date] = { ...day, items: hand(day.items), ...(day.rest ? { rest: { aside: hand(day.rest.aside) } } : {}) }
  }
  return { ...state, days }
}

/* --------------------------------------------------------------- actions */

function start(state: GameState, { campaignId, spellId, startsOn = state.today }: Extract<CampaignAction, { type: 'startRun' }>): GameState {
  const campaign = readyCampaign(campaignId)
  if (!campaign || startsOn < state.today) return state
  const month = campaign.kind === 'month'
  const spell = month ? state.spells.find((s) => s.id === spellId && isOpen(s)) : undefined
  if (month && !spell) return state
  if (notNow(state, campaign, spell?.id)) return state
  const run: CampaignRun = {
    id: newId(),
    campaignId,
    name: !month ? campaign.name : campaign.catalogId ? (campaign.known?.[startsOn.slice(5)] ?? campaign.name) : `A month of “${spell!.name}”`,
    spellId: spell?.id ?? null,
    startsOn: month ? startsOn : state.today,
    earlier: [],
    endsOn: month ? monthEnd(startsOn) : null,
    filledFor: null,
    skipped: [],
    doneOn: null,
    leftOn: null,
  }
  // A rest day stays one, so it begins tomorrow.
  const tomorrow = addDays(state.today, 1)
  return fillRuns({ ...state, runs: [...state.runs, run] }, getDay(state, state.today).rest ? [tomorrow] : [state.today, tomorrow])
}

export function applyCampaign(state: GameState, action: CampaignAction): GameState {
  if (action.type === 'startRun') return start(state, action)
  const run = openRuns(state).find((r) => r.id === action.runId)
  if (!run) return state
  switch (action.type) {
    case 'prepareRun': {
      if (action.date < state.today || getDay(state, action.date).rest) return state
      const next = place(state, run, action.date, false)
      // A plan goes on from here. A month leaves the days after as they are.
      const filledFor = isMonth(run) && run.filledFor && run.filledFor > action.date ? run.filledFor : action.date
      return next === state ? state : patch(next, run.id, { filledFor })
    }
    case 'skipStep': {
      const left = planOf(state, run).flatMap(stepsLeft)
      if (left.length < 2 || !left.some((s) => s.id === action.stepId)) return state
      const tomorrow = addDays(state.today, 1)
      const cleared = clear(state, run, (i) => i.step === action.stepId)
      const skipped = patch(cleared, run.id, { skipped: [...run.skipped, action.stepId] })
      return fill(cleared === state ? skipped : refill(skipped, run, tomorrow), run.id, tomorrow)
    }
    case 'endRun':
      return patch(clear(handToRepeat(state, run), run), run.id, { leftOn: state.today })
  }
}
