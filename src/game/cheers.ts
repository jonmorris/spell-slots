import { addDays, weekday } from './date'
import { HIGHER } from './catalog'
import { practiceDates } from './practice'
import { daysTowards, isAdded, isEarned, tierOf } from './tiers'
import { daysDone } from './share'
import type { GameState, Item } from './types'

/* On trial: the few words a spell sometimes says once it is cast. See
   docs/DECISIONS.md, "A kind word, now and then". Every line has to be true, no longer
   than three words, and be fine on something sad, because players write their own spells. */

/** About one cast in this many gets a plain line. */
const PLAIN_ODDS = 5
/** Days before the same line can come back. */
const REST_DAYS = 14

export const PLAIN = [
  'Nicely done',
  'Well done',
  'Good work',
  'You did it',
  'That one counts',
  'Slot well spent',
  'Time well spent',
  'Good magic',
  'Worth the magic',
  'The page glows',
]

/** Wards only ever get these. A count of days held would leave people afraid to lose it. */
export const WARD = ['Good work', 'That one counts', 'Strong shield', 'Quiet strength']

/** By how many days it was done this week. */
export const WEEK: Record<number, string[]> = {
  3: ['3 this week', 'Finding a rhythm'],
  5: ['5 this week', 'On a roll'],
}

export const inAll = (days: number) => `That’s ${days} days`
export const nearTier = (tier: number) => `Almost tier ${tier}`

const isRound = (days: number) => days === 10 || days === 25 || (days > 0 && days % 50 === 0)

/** The same number for the same text, so undoing a cast and casting again can't fish for another line. */
const numberFrom = (text: string) => [...text].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7)

/** What to say about a spell that was just cast today, if anything. Most of the time it is nothing. */
export function cheerFor(state: GameState, item: Item): string | undefined {
  const { today } = state
  const days = item.ward ? 0 : daysDone(state, item.spellId)
  if (isRound(days)) return inAll(days)

  const others = (date: string) => (state.days[date]?.items ?? []).filter((i) => i.id !== item.id).flatMap((i) => i.cheer ?? [])
  if (others(today).length > 0) return undefined

  const said = new Set(Array.from({ length: REST_DAYS }, (_, i) => others(addDays(today, -i))).flat())
  const seed = numberFrom(item.id)
  const pick = (lines: string[]) => {
    const fresh = lines.filter((line) => !said.has(line))
    return fresh[Math.floor(seed / PLAIN_ODDS) % fresh.length]
  }

  if (!item.ward) {
    const { catalogId } = state.spells.find((s) => s.id === item.spellId) ?? {}
    const next = HIGHER.find((e) => e.needs.spell === catalogId && !isEarned(state, e.id) && !isAdded(state, e.id))
    const sunday = addDays(today, -weekday(today))
    const thisWeek = practiceDates(state, item.spellId).filter((d) => d >= sunday && d <= today).length
    const fact = pick([
      ...(next && next.needs.times - daysTowards(state, next) === 2 ? [nearTier(tierOf(next.id))] : []),
      ...(WEEK[thisWeek] ?? []),
    ])
    if (fact) return fact
  }
  return seed % PLAIN_ODDS === 0 ? pick(item.ward ? WARD : PLAIN) : undefined
}
