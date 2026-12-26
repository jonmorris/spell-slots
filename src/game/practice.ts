import { addDays, daysBetween, weekday } from './date'
import type { Day, GameState } from './types'

/* What the history says about each activity. An activity is a spell or a
   cantrip, and everything here is derived, so undoing a cast undoes it too. */

/** An amount such as 5 pages. Units are never added to each other. */
interface Amount {
  value: number
  unit: string
}

export interface ActivityRecord {
  id: string
  name: string
  /** Dates it was completed on. One date counts once. */
  times: number
  weeks: number
  /** Highest completed target in each unit. */
  highest: string[]
  /** Sum of completed targets in each unit. */
  total: string[]
}

/** Reads "5 pages" as an amount. Anything without a leading number has none. */
export function parseAmount(target: string): Amount | null {
  const match = /^(\d+(?:\.\d+)?)\s*(\S.*)$/.exec(target.trim())
  if (!match) return null
  const unit = match[2].toLowerCase()
  return { value: Number(match[1]), unit: unit.length > 2 ? unit.replace(/([^s])s$/, '$1') : unit }
}

/** Every date an activity was completed on, oldest first. */
export function practiceDates(state: GameState, id: string): string[] {
  const did = (day: Day) =>
    day.items.some((i) => i.spellId === id && i.done) ||
    day.extras.some((x) => x.spellId === id) ||
    day.cantrips.some((c) => c.cantripId === id && c.done)
  return Object.values(state.days).filter(did).map((d) => d.date).sort()
}

/** The longest run of weeks with at least one of these dates in each. Weeks start on Sunday. */
export function longestWeekRun(dates: string[]): number {
  const weeks = [...new Set(dates.map((d) => addDays(d, -weekday(d))))].sort()
  let best = 0
  let run = 0
  weeks.forEach((week, i) => {
    run = i > 0 && daysBetween(weeks[i - 1], week) === 7 ? run + 1 : 1
    best = Math.max(best, run)
  })
  return best
}

const format = ({ value, unit }: Amount) =>
  `${Number(value.toFixed(2)).toLocaleString()} ${value === 1 || unit.length <= 2 ? unit : `${unit}s`}`

function amounts(state: GameState, id: string): Pick<ActivityRecord, 'highest' | 'total'> {
  const units = new Map<string, { highest: number; total: number }>()
  // Targets without a number can only be ranked by their tier.
  let wording: { tier: number; target: string } | null = null
  for (const date of Object.keys(state.days).sort()) {
    for (const item of state.days[date].items) {
      if (item.spellId !== id || !item.done || !item.target) continue
      const amount = parseAmount(item.target)
      if (amount) {
        const seen = units.get(amount.unit) ?? { highest: 0, total: 0 }
        units.set(amount.unit, { highest: Math.max(seen.highest, amount.value), total: seen.total + amount.value })
      } else if (!wording || (item.tier ?? 0) >= wording.tier) {
        wording = { tier: item.tier ?? 0, target: item.target }
      }
    }
  }
  const measured = [...units].map(([unit, u]) => ({ unit, ...u }))
  return {
    highest: [...measured.map((u) => format({ value: u.highest, unit: u.unit })), ...(wording ? [wording.target] : [])],
    total: measured.map((u) => format({ value: u.total, unit: u.unit })),
  }
}

/** Records for everything ever completed, most practised first. */
export function activityRecords(state: GameState): ActivityRecord[] {
  // Later days win, so an activity shows the name it had last.
  const names = new Map<string, string>()
  for (const date of Object.keys(state.days).sort()) {
    const day = state.days[date]
    // A step of a campaign is done once, so it has no record to keep.
    for (const i of day.items) if (i.done && !i.step) names.set(i.spellId, i.name)
    for (const x of day.extras) if (x.spellId) names.set(x.spellId, x.name)
    for (const c of day.cantrips) if (c.done) names.set(c.cantripId, c.name)
  }
  for (const s of state.spells) if (names.has(s.id)) names.set(s.id, s.name)
  return [...names]
    .map(([id, name]) => {
      const dates = practiceDates(state, id)
      return { id, name, times: dates.length, weeks: longestWeekRun(dates), ...amounts(state, id) }
    })
    .sort((a, b) => b.times - a.times || a.name.localeCompare(b.name))
}
