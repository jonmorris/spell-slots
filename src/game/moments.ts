import { currentSideQuest } from './sidequests'
import { getDay, timesCast, wardsToMark, type Action } from './state'
import type { GameState } from './types'

/** What a phone can mark with a buzz: something done, the last spell of the day, or a level claimed. */
export type Moment = 'cast' | 'dayDone' | 'levelUp'

/** The moment an action made, if any. Undoing, preparing and a new day never make one. */
export function momentOf(before: GameState, action: Action, after: GameState): Moment | null {
  switch (action.type) {
    case 'claimLevel':
      return after.level > before.level ? 'levelUp' : null
    case 'toggleItem': {
      const { items, rest } = getDay(after, after.today)
      if (!items.find((i) => i.id === action.itemId)?.done) return null
      return !rest && items.every((i) => i.done) ? 'dayDone' : 'cast'
    }
    case 'holdLate':
      return wardsToMark(after).find((i) => i.id === action.itemId)?.done ? 'cast' : null
    case 'toggleCantrip': {
      const times = (state: GameState) => {
        const record = getDay(state, state.today).cantrips.find((c) => c.cantripId === action.cantripId)
        return record ? timesCast(record) : 0
      }
      return times(after) > times(before) ? 'cast' : null
    }
    case 'toggleSideQuest':
      return currentSideQuest(after)?.doneOn ? 'cast' : null
    // Turning it on gives one, to show what it feels like.
    case 'setVibrate':
      return action.value ? 'cast' : null
    default:
      return null
  }
}
