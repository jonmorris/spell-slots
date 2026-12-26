import { currentSideQuest } from './sidequests'
import { getDay, timesCast, wardsToMark, type Action } from './state'
import type { GameState } from './types'

/** What a buzz or a sound can mark: something done, the last spell of the day, or a level claimed. */
export type Moment = 'cantrip' | 'cast' | 'ward' | 'dayDone' | 'levelUp'

/** The moment an action made, if any. Undoing, preparing and a new day never make one. */
export function momentOf(before: GameState, action: Action, after: GameState): Moment | null {
  switch (action.type) {
    case 'claimLevel':
      return after.level > before.level ? 'levelUp' : null
    case 'toggleItem': {
      const { items, rest } = getDay(after, after.today)
      const item = items.find((i) => i.id === action.itemId)
      if (!item?.done) return null
      if (!rest && items.every((i) => i.done)) return 'dayDone'
      return item.ward ? 'ward' : 'cast'
    }
    case 'holdLate':
      return wardsToMark(after).find((i) => i.id === action.itemId)?.done ? 'ward' : null
    case 'toggleCantrip': {
      const times = (state: GameState) => {
        const record = getDay(state, state.today).cantrips.find((c) => c.cantripId === action.cantripId)
        return record ? timesCast(record) : 0
      }
      return times(after) > times(before) ? 'cantrip' : null
    }
    case 'toggleSideQuest':
      return currentSideQuest(after)?.doneOn ? 'cast' : null
    case 'finishQuest':
      return after !== before ? 'cast' : null
    case 'toggleTask':
      return after.quests.some((q) => q.groups.some((g) => g.tasks.some((t) => t.id === action.taskId && t.doneOn === after.today))) && after !== before ? 'cast' : null
    default:
      return null
  }
}
