import type { LadderId } from './config'

export type Recurrence =
  | { kind: 'none' }
  | { kind: 'daily' }
  | { kind: 'weekly'; days: number[] }
  | { kind: 'monthly'; day: number }
  /** Month is 1 to 12. */
  | { kind: 'yearly'; month: number; day: number }

/** A measurable outcome reached over many sessions, such as finishing a book. */
export interface Goal {
  total: number
  /** Where it stood when the goal was set. */
  start: number
  unit: string
  /** The usual amount for one session. */
  session: number
  finishedOn: string | null
}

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
  goal: Goal | null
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
  /** What a session of a multi-day spell added, in the goal's unit. */
  amount?: number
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
export type AbilityId =
  | 'records'
  | 'mastery'
  | 'ladders'
  | 'goals'
  | 'interest'
  | 'week'
  | 'combinations'
  | 'books'
  | 'challenges'
  | 'signature'
  | 'campaigns'
  | 'archmage'

export type MasteryAnswer = 'keep' | 'adjust' | 'later'

/** One of the player's activities. A learned cantrip is still listed as its spell. */
export interface Member {
  kind: 'spell' | 'cantrip'
  id: string
}

/** A named list of activities: a combination, or a custom spellbook. */
export interface Collection {
  id: string
  name: string
  members: Member[]
}

export type InterestId = 'knowledge' | 'fitness' | 'creativity'

export interface ChallengeRun {
  id: string
  challengeId: string
  /** The activity it counts, or null for a themed one that counts a whole interest. */
  spellId: string | null
  startedOn: string
  doneOn: string | null
}

export interface Milestone {
  id: string
  name: string
  /** Completions of its spells that finish it. */
  needed: number
  spellIds: string[]
  doneOn: string | null
  /** Marked done by the player, whatever the count says. */
  byHand: boolean
}

export interface Campaign {
  id: string
  name: string
  startedOn: string
  milestones: Milestone[]
  doneOn: string | null
}

/** Something finished for good. Kept even when what earned it is deleted. */
export interface Accomplishment {
  id: string
  kind: 'goal' | 'challenge' | 'campaign' | 'book'
  sourceId: string
  name: string
  date: string
}

export interface Signature {
  spellId: string
  /** Which emblem it wears. */
  art: number
}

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
  /** Which balance `xp` was earned under. */
  balance: number
  /** Always the level `xp` reaches. Only undoing something from today can lower it. */
  level: number
  levelLog: { level: number; date: string }[]
  /** Highest level the player has been told about. */
  seenLevel: number
  preferredLimit: number | null
  concentration: Concentration | null
  /** Answers to ability offers. An ability not listed hasn't been answered. */
  abilities: Partial<Record<AbilityId, 'on' | 'off'>>
  interest: InterestId | null
  /** Spell ids pencilled in for a date. They hold no slot until prepared. */
  tentative: Record<string, string[]>
  combinations: Collection[]
  books: Collection[]
  challenges: ChallengeRun[]
  campaigns: Campaign[]
  accomplishments: Accomplishment[]
  signature: Signature | null
  settings: { reduceMotion: boolean }
}
