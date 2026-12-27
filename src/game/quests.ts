import { BOX_STEP, INTRO_ID } from './intro'
import { emptyDay, newId } from './state'
import type { GameState, Quest, QuestGroup, QuestTask } from './types'

/* On trial. A quest is something done once that takes more than one task, such as gifts for
   several people. Nothing in it is locked, and no task uses a slot. A finished task is kept as
   an extra on its day, so the history and its XP still read correctly if quests are taken out. */

/** What the editor hands over. It can't say what is done: only Focus completes anything. */
export interface QuestDraft {
  id: string
  name: string
  groups: { id: string; name: string; tasks: { id: string; name: string }[] }[]
}

export type QuestAction =
  /** Starts a quest, or changes an open one. */
  | { type: 'saveQuest'; quest: QuestDraft }
  /** Completes a task, or takes that back on the same day. */
  | { type: 'toggleTask'; questId: string; taskId: string }
  /** Finishes a quest whose last open task was taken out instead of done. */
  | { type: 'finishQuest'; questId: string }
  /** Takes a quest off today without losing any of it, or brings it back. */
  | { type: 'setAside'; questId: string; aside: boolean }
  | { type: 'deleteQuest'; questId: string }

export interface QuestTemplate {
  id: string
  name: string
  /** What it asks for, said before it is picked. */
  about: string
  /** Asked first. With `many`, each answer gets a group with all the tasks in it. */
  ask?: { title: string; label: string; example?: string; many: boolean }
  /** What the quest is called, from the answer if there is one. */
  called: (answer: string) => string
  /** Heads the list of tasks to choose from. */
  choose: string
  tasks: { name: string; on: boolean }[]
}

const on = (...names: string[]) => names.map((name) => ({ name, on: true }))
const off = (...names: string[]) => names.map((name) => ({ name, on: false }))

/** Drafts. Each is a start the player can change, not a plan to follow. */
export const TEMPLATES: QuestTemplate[] = [
  {
    id: 'gifts', name: 'Shop for gifts', about: 'A short list for each person',
    ask: { title: 'Who are you shopping for?', label: 'Add a person', many: true },
    called: () => 'Gift shopping',
    choose: 'What does each gift need?',
    tasks: [...on('Choose a gift', 'Buy it', 'Wrap it'), ...off('Mail it')],
  },
  {
    id: 'trip', name: 'Plan a trip', about: 'Travel, a place to stay and packing',
    ask: { title: 'Where are you going?', label: 'Place', example: 'The coast', many: false },
    called: (place) => (place ? `Trip: ${place}` : 'Plan a trip'),
    choose: 'What needs doing?',
    tasks: [...on('Pick the dates', 'Book your travel', 'Book somewhere to stay', 'Write a packing list', 'Pack'), ...off('Check passports', 'Ask someone to water the plants')],
  },
  {
    id: 'party', name: 'Throw a party', about: 'Guests, food and getting ready',
    called: () => 'Throw a party',
    choose: 'What needs doing?',
    tasks: [...on('Pick a date', 'Invite people', 'Plan the food', 'Buy food and drinks', 'Tidy up'), ...off('Order a cake', 'Make a playlist', 'Put up decorations')],
  },
  {
    id: 'room', name: 'Clear out a room', about: 'What to keep, what goes, and a clean floor',
    ask: { title: 'Which room?', label: 'Room', example: 'Garage', many: false },
    called: (room) => (room ? `Clear out: ${room}` : 'Clear out a room'),
    choose: 'What needs doing?',
    tasks: [...on('Take out the trash', 'Decide what to keep', 'Give away what you don’t need', 'Put everything back', 'Clean the floor'), ...off('Sell something', 'Take a load to the dump')],
  },
]

/** The list a template makes. Tasks sit in one unnamed group unless there is a group for each answer. */
export function fromTemplate(template: QuestTemplate, answers: string[], tasks: string[]): QuestDraft {
  const group = (name: string) => ({ id: newId(), name, tasks: tasks.map((task) => ({ id: newId(), name: task })) })
  return {
    id: newId(),
    name: template.called(answers[0] ?? ''),
    groups: template.ask?.many ? answers.map(group) : [group('')],
  }
}

export const tasksOf = (quest: Quest): QuestTask[] => quest.groups.flatMap((g) => g.tasks)

/** Whether no task is left. The quest itself is only finished on Focus. */
export const isQuestDone = (quest: Quest): boolean => tasksOf(quest).length > 0 && tasksOf(quest).every((t) => t.doneOn)

/** Whether its steps complete by themselves. See game/intro.ts. */
export const isIntro = (quest: Quest): boolean => quest.id === INTRO_ID

/** Whether a task is finished by ticking its box. The intro's others complete when the player does them. */
export const byHand = (quest: Quest, taskId: string): boolean => !isIntro(quest) || taskId === BOX_STEP

/** What a task is called away from its list, such as "Dad: Buy the book". The intro's groups only sort its list. */
export const taskLabel = (group: QuestGroup, task: QuestTask): string => (group.name && !group.id.startsWith(INTRO_ID) ? `${group.name}: ${task.name}` : task.name)

/** The first task still to do, in the order of the list. It is only a suggestion: any of them can be done. */
export function nextTask(quest: Quest): { group: QuestGroup; task: QuestTask } | null {
  for (const group of quest.groups) {
    const task = group.tasks.find((t) => !t.doneOn)
    if (task) return { group, task }
  }
  return null
}

/** The quests today shows: every open one, and any finished today, which can still be undone. */
export const questsToday = (state: GameState): Quest[] =>
  state.quests.filter((q) => !q.aside && (q.doneOn === null || q.doneOn === state.today))

export const openQuests = (state: GameState): Quest[] => state.quests.filter((q) => !q.aside && !q.doneOn)

/** The days any of a quest's tasks were done on. */
export const questDates = (state: GameState, questId: string): string[] =>
  Object.values(state.days).filter((d) => d.extras.some((x) => x.questId === questId)).map((d) => d.date)

const patch = (state: GameState, questId: string, change: (quest: Quest) => Quest): GameState => ({
  ...state,
  quests: state.quests.map((q) => (q.id === questId ? change(q) : q)),
})

/** A draft without blanks, keeping when each task was done. Null when there is nothing left to do in it. */
function tidy(draft: QuestDraft, before: Quest | undefined): Pick<Quest, 'name' | 'groups'> | null {
  const doneOn = new Map(before ? tasksOf(before).map((t) => [t.id, t.doneOn]) : [])
  const name = draft.name.trim()
  const groups = draft.groups
    .map((g) => ({
      id: g.id,
      name: g.name.trim(),
      tasks: g.tasks
        .map((t) => ({ id: t.id, name: t.name.trim(), doneOn: doneOn.get(t.id) ?? null }))
        .filter((t) => t.name),
    }))
    .filter((g) => g.name || g.tasks.length > 0)
  return name && groups.some((g) => g.tasks.length > 0) ? { name, groups } : null
}

/** Completes a task, or takes that back on the same day. */
export function toggleTask(state: GameState, quest: Quest, taskId: string): GameState {
  const group = quest.groups.find((g) => g.tasks.some((t) => t.id === taskId))
  const task = group?.tasks.find((t) => t.id === taskId)
  // Only today can be undone.
  if (!group || !task || (task.doneOn && task.doneOn !== state.today)) return state
  const day = state.days[state.today] ?? emptyDay(state.today)
  const others = day.extras.filter((x) => x.id !== task.id)
  const extras = task.doneOn ? others : [...others, { id: task.id, name: taskLabel(group, task), spellId: null, questId: quest.id }]
  const doneOn = task.doneOn ? null : state.today
  const groups = quest.groups.map((g) => ({ ...g, tasks: g.tasks.map((t) => (t.id === taskId ? { ...t, doneOn } : t)) }))
  const after = { ...quest, groups }
  return { ...patch(state, quest.id, () => ({ ...after, doneOn: isQuestDone(after) ? state.today : null })), days: { ...state.days, [state.today]: { ...day, extras } } }
}

export function applyQuest(state: GameState, action: QuestAction): GameState {
  const id = action.type === 'saveQuest' ? action.quest.id : action.questId
  const quest = state.quests.find((q) => q.id === id)
  if (action.type === 'deleteQuest') return quest ? { ...state, quests: state.quests.filter((q) => q !== quest) } : state
  // One finished on an earlier day stays as it was.
  if (quest?.doneOn && quest.doneOn !== state.today) return state

  // The intro has nothing to edit, and one step to tick.
  if (quest && isIntro(quest) && action.type !== 'setAside' && !(action.type === 'toggleTask' && byHand(quest, action.taskId))) return state

  if (action.type === 'saveQuest') {
    const saved = tidy(action.quest, quest)
    if (!saved) return state
    // Editing never finishes a quest, but a new task opens one finished today again.
    if (quest) return patch(state, id, (q) => ({ ...q, ...saved, doneOn: isQuestDone({ ...q, ...saved }) ? q.doneOn : null }))
    return { ...state, quests: [...state.quests, { id, ...saved, startedOn: state.today, aside: false, doneOn: null }] }
  }
  if (!quest) return state
  if (action.type === 'setAside') return patch(state, id, (q) => ({ ...q, aside: action.aside }))
  if (quest.aside) return state
  if (action.type === 'finishQuest') return isQuestDone(quest) ? patch(state, id, (q) => ({ ...q, doneOn: state.today })) : state
  return toggleTask(state, quest, action.taskId)
}
