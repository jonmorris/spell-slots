import type { LadderId } from './config'

export type Recurrence =
  | { kind: 'none' }
  | { kind: 'daily' }
  | { kind: 'weekly'; days: number[] }
  | { kind: 'monthly'; day: number }
  /** Month is 1 to 12. */
  | { kind: 'yearly'; month: number; day: number }

/** A thing saved in the Spellbook. Its dated occurrences live in days. */
export interface Spell {
  id: string
  name: string
  notes: string
  due: string | null
  recurrence: Recurrence
  /** Things to get ready. With a weekly, monthly or yearly repeat, this makes it a ritual. */
  checklist: string[]
  cue: string
  fallback: string
  ladder: LadderId | null
  /** The player's own ladder, easiest first. */
  tiers: string[] | null
  /** Ladders this one replaced, oldest first, each with the date it was replaced. */
  pastTiers: { tiers: string[]; until: string }[]
  /** Default target on the ladder, 1 to 9. */
  target: number
  catalogId: string | null
  archived: boolean
  createdAt: number
  /** Set while a one-off is completed, so it stops being suggested. */
  doneOn: string | null
  /** Highest target whose suggestion was declined. */
  declinedTarget: number
  /** Set when mastery was earned but there was no room for the cantrip yet. */
  eligibleOn: string | null
  /** The mastery question stays quiet until this date. */
  askAfter: string | null
  /** Set while this is a cantrip instead. Its id, history and settings stay here. */
  learned: { minimum: string; on: string } | null
}

export interface Done {
  done: boolean
  doneAt: number | null
  timeZone?: string
}

export interface Tick {
  text: string
  done: boolean
}

/** A prepared priority. It holds one slot for its date. */
export interface Item extends Done {
  id: string
  spellId: string
  name: string
  cue: string
  /** Snapshot of the chosen target, such as "5 pages". */
  target: string | null
  tier: number | null
  /** The ritual's checklist for this occurrence. Absent on anything else. */
  checklist?: Tick[]
}

/** A scheduled recurrence of a spell, kept whether or not it was prepared. */
export interface Occurrence extends Done {
  spellId: string
  name: string
}

export interface CantripRecord extends Done {
  cantripId: string
  name: string
}

export interface Extra {
  id: string
  name: string
  spellId: string | null
}

export interface Day {
  date: string
  items: Item[]
  routines: Occurrence[]
  cantrips: CantripRecord[]
  extras: Extra[]
}

export interface Enrollment {
  /** A catalog id, or a spell's own id once it has been learned. */
  cantripId: string
  days: number[]
  option: string | null
  startsOn: string
  /** First date it no longer applies. */
  endsOn: string | null
}

/** The one prepared spell being focused on, with an optional timer. */
export interface Concentration {
  itemId: string
  /** Null until the player asks for a timer. */
  timer: {
    /** Time counted before the current run. */
    elapsed: number
    /** When the current run began, or null while paused. */
    runningSince: number | null
  } | null
}

/** Optional abilities a level can offer. */
export type AbilityId = 'records' | 'mastery' | 'ladders'

export type MasteryAnswer = 'keep' | 'adjust' | 'later'

export type PlanWhen = 'evening' | 'morning' | 'any'

export interface GameState {
  version: 2
  onboarded: boolean
  today: string
  enrolledOn: string
  planWhen: PlanWhen
  spells: Spell[]
  cantrips: Enrollment[]
  days: Record<string, Day>
  xp: number
  /** Dates that have had their one XP award. */
  awarded: string[]
  /** Highest level reached. Never lowered. */
  level: number
  levelLog: { level: number; date: string }[]
  /** Highest level the player has been told about. */
  seenLevel: number
  preferredLimit: number | null
  concentration: Concentration | null
  /** Answers to ability offers. An ability not listed hasn't been answered. */
  abilities: Partial<Record<AbilityId, 'on' | 'off'>>
  settings: { reduceMotion: boolean }
}
