import { keyToDate } from './date'
import { notNow, readyCampaign } from './campaigns'
import type { ReadyCampaign } from './campaign-kinds'
import type { GameState } from './types'

/* On trial. The quest board shows a few campaigns that suit the time of year. It only suggests:
   every campaign can be started at any time, and nothing says that the board has changed. */

export type Season = 'winter' | 'spring' | 'summer' | 'fall'
const SEASONS: Season[] = ['winter', 'spring', 'summer', 'fall']

export const BOARD_SIZE = 3

/** For a time of the calendar, wherever someone lives. By month, from 1. */
const BY_MONTH: Record<number, string[]> = {
  1: ['dry-month', 'budget-week'],
  11: ['grateful-week'],
  12: ['dry-month', 'grateful-week'],
}

/** For the weather outside. The last ones only show when earlier ones are under way. */
const BY_SEASON: Record<Season, string[]> = {
  winter: ['better-nights', 'lighter-home', 'sleep-reset', 'kitchen-reset'],
  spring: ['spring-cleaning', 'smell-the-roses', 'first-5k', 'closet-reset'],
  summer: ['summer-slowdown', 'more-vegetables', 'quieter-phone', 'smell-the-roses'],
  fall: ['closet-reset', 'home-for-dinner', 'money-in-order', 'house-reset'],
}

/** The season by whole months. South of the equator it is half a year on, which the player says themselves. */
export function seasonOf(date: string, southern: boolean): Season {
  const month = keyToDate(date).getMonth() + 1
  return SEASONS[(Math.floor((month % 12) / 3) + (southern ? 2 : 0)) % 4]
}

/** What is on the board today. One under way makes room for the next. */
export function questBoard(state: GameState): ReadyCampaign[] {
  const month = keyToDate(state.today).getMonth() + 1
  const ids = new Set([...(BY_MONTH[month] ?? []), ...BY_SEASON[seasonOf(state.today, state.settings.southern)]])
  return [...ids]
    .flatMap((id) => readyCampaign(id) ?? [])
    .filter((c) => !c.retired && !notNow(state, c))
    .slice(0, BOARD_SIZE)
}

/** Every campaign the board can show, for the tests. */
export const ON_BOARD = [...Object.values(BY_MONTH), ...Object.values(BY_SEASON)].flat()
