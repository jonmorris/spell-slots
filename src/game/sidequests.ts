import { daysBetween } from './date'
import { emptyDay, newId } from './state'
import type { GameState, SideQuest } from './types'

/* On trial. Everything about side quests is here and in SideQuest.tsx, apart from
   one field in the save. A finished one is kept as an extra, so the history and its
   XP still read correctly if side quests are taken out. */

/** Drafts. Each is small, fits in any day, has a clear end and isn't already a spell or cantrip. */
export const SIDE_QUESTS = [
  'Message someone you haven’t talked to in a while',
  'Take a different way home',
  'Listen to an album from start to finish',
  'Give away one thing you don’t use',
  'Look through old photos for ten minutes',
  'Tell someone they did a good job',
  'Try a food you’ve never had',
  'Fix one small thing that bugs you',
  'Write someone a thank-you note',
  'Eat one meal away from a screen',
  'Unsubscribe from five emails you never read',
  'Sit outside for ten minutes',
  'Return something you borrowed',
  'Draw something in front of you',
]

export type SideQuestAction =
  | { type: 'takeSideQuest'; name: string }
  | { type: 'toggleSideQuest' }
  | { type: 'dropSideQuest' }

/** The day's suggestion. It changes each day whether or not the last one was taken. */
export function suggestedSideQuest(date: string): string {
  const n = daysBetween('2026-01-01', date) % SIDE_QUESTS.length
  return SIDE_QUESTS[(n + SIDE_QUESTS.length) % SIDE_QUESTS.length]
}

/** The one taken on. It waits until it is done or removed, and a finished one makes way the next day. */
export function currentSideQuest(state: GameState): SideQuest | null {
  const quest = state.sideQuest
  return quest?.doneOn && quest.doneOn !== state.today ? null : quest
}

export function applySideQuest(state: GameState, action: SideQuestAction): GameState {
  const quest = currentSideQuest(state)
  if (action.type === 'takeSideQuest') {
    const name = action.name.trim()
    return quest || !name ? state : { ...state, sideQuest: { id: newId(), name, doneOn: null } }
  }
  if (!quest) return state
  if (action.type === 'dropSideQuest') return quest.doneOn ? state : { ...state, sideQuest: null }

  const day = state.days[state.today] ?? emptyDay(state.today)
  const others = day.extras.filter((x) => x.id !== quest.id)
  const extras = quest.doneOn ? others : [...others, { id: quest.id, name: quest.name, spellId: null }]
  return {
    ...state,
    sideQuest: { ...quest, doneOn: quest.doneOn ? null : state.today },
    days: { ...state.days, [state.today]: { ...day, extras } },
  }
}
