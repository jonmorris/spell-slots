import { addDays } from './date'
import { toggleTask } from './quests'
import { getDay, timesCast, type Action } from './state'
import type { GameState, Quest } from './types'

/* On trial. The quest everyone is offered after setup, with things to try in the app. It is kept as an
   ordinary quest, but only its first step is ticked by hand: the rest complete when the player does them. */

/** A screen a new player is sent to look at. */
export type Look = 'tree' | 'xp'

export type IntroAction =
  /** Notes that a screen was opened. It only matters while its step is open. */
  | { type: 'look'; at: Look }
  /** Says yes to the offer of the quest, on Focus or later from Messages. */
  | { type: 'acceptIntro' }
  /** For testing: takes the quest away and offers it again, and lets the tips come up again. */
  | { type: 'debugIntro' }

export const INTRO_ID = 'intro'
/** The first step, and the only one ticked by hand. It teaches that a quest is boxes to check. */
export const BOX_STEP = 'intro-box'

interface Step {
  id: string
  name: string
  hint: string
  /** Whether what just happened was this step. `before` and `after` are always the same day. */
  done: (before: GameState, after: GameState, action: Action) => boolean
  /** Whether they did it before taking the quest, so it is left out. */
  tried?: (state: GameState) => boolean
}

const spellsCast = (s: GameState) => getDay(s, s.today).items.filter((i) => i.done && !i.ward).length
const cantripsCast = (s: GameState) => getDay(s, s.today).cantrips.reduce((n, c) => n + timesCast(c), 0)
const tomorrow = (s: GameState) => getDay(s, addDays(s.today, 1)).items
const wards = (s: GameState) => [...getDay(s, s.today).items, ...tomorrow(s)].filter((i) => i.ward).length
const ownSpells = (s: GameState) => s.spells.filter((x) => !x.catalogId).length
const looked = (at: Look): Step['done'] => (_, __, action) => action.type === 'look' && action.at === at

/** Drafts. What is asked, and in what order, is for the owner to judge. */
export const INTRO: { id: string; name: string; steps: Step[] }[] = [
  {
    id: 'intro-day', name: 'First steps', steps: [
      { id: BOX_STEP, name: 'Check this box', hint: 'You’ll do this in quests you make yourself', done: () => false },
      { id: 'intro-cast', name: 'Cast a spell', hint: 'Do what’s in a slot, then cast it on Focus', done: (a, b) => spellsCast(b) > spellsCast(a), tried: (s) => Object.values(s.days).some((d) => d.items.some((i) => i.done && !i.ward)) },
      { id: 'intro-cantrip', name: 'Cast a cantrip', hint: 'Tap one each time you do it', done: (a, b) => cantripsCast(b) > cantripsCast(a), tried: (s) => Object.values(s.days).some((d) => d.cantrips.some((c) => c.done)) },
      { id: 'intro-ahead', name: 'Prepare a spell for tomorrow', hint: 'On the Tomorrow page of Focus', done: (a, b) => tomorrow(b).length > tomorrow(a).length, tried: (s) => tomorrow(s).length > 0 },
    ],
  },
  {
    id: 'intro-look', name: 'Look around', steps: [
      { id: 'intro-tree', name: 'Visit the skill tree', hint: 'Where harder spells and new books open', done: looked('tree') },
      { id: 'intro-own', name: 'Add a spell of your own', hint: 'Anything you’d like to do, in your words', done: (a, b) => ownSpells(b) > ownSpells(a), tried: (s) => ownSpells(s) > 0 },
      { id: 'intro-xp', name: 'See what earned you XP', hint: 'Tap the bar at the top of any screen', done: looked('xp') },
    ],
  },
  {
    id: 'intro-ready', name: 'When you’re ready', steps: [
      { id: 'intro-level', name: 'Reach level 2', hint: 'It comes with a second slot', done: (_, b) => b.level >= 2, tried: (s) => s.level >= 2 },
      { id: 'intro-ward', name: 'Prepare a ward', hint: 'Something to hold off from all day', done: (a, b) => wards(b) > wards(a), tried: (s) => Object.values(s.days).some((d) => d.items.some((i) => i.ward)) },
    ],
  },
]

const STEPS = INTRO.flatMap((g) => g.steps)

export const hintFor = (taskId: string): string | undefined => STEPS.find((s) => s.id === taskId)?.hint

/** Gives the player the quest, in place of any they had, with only what they haven't tried yet. */
export function startIntro(state: GameState): GameState {
  const quest: Quest = {
    id: INTRO_ID,
    name: 'Learn the ropes',
    groups: INTRO.map(({ id, name, steps }) => ({ id, name, tasks: steps.filter((s) => !s.tried?.(state)).map((s) => ({ id: s.id, name: s.name, doneOn: null })) })).filter((g) => g.tasks.length > 0),
    startedOn: state.today,
    aside: false,
    doneOn: null,
  }
  return { ...state, quests: [...state.quests.filter((q) => q.id !== INTRO_ID), quest] }
}

/** Completes the steps an action was. Undoing the action later leaves them, since it was tried. */
export function noteIntro(before: GameState, after: GameState, action: Action): GameState {
  const open = (s: GameState) => s.quests.find((q) => q.id === INTRO_ID && !q.aside && !q.doneOn)
  // A new day fills slots by itself, and a backup isn't something the player just did.
  if (!open(before) || !open(after) || before.today !== after.today || action.type === 'tick' || action.type === 'replaceState') return after
  return STEPS.filter((s) => s.done(before, after, action)).reduce((s, step) => {
    const quest = open(s)
    const task = quest?.groups.flatMap((g) => g.tasks).find((t) => t.id === step.id)
    return quest && task && !task.doneOn ? toggleTask(s, quest, step.id) : s
  }, after)
}
