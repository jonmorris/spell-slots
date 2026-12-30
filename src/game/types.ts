/** What makes a spell a multi-day spell: a total reached over many sessions, such as finishing a book. */
export interface Goal {
  total: number
  /** Where it stood when the goal was set. */
  start: number
  unit: string
  /** The usual amount for one session. */
  session: number
  finishedOn: string | null
}

/** A thing saved in the Spellbook. Each date it is prepared for lives in days. */
export interface Spell {
  id: string
  name: string
  notes: string
  due: string | null
  /** Things to get ready. Having any makes it a ritual. */
  checklist: string[]
  cue: string
  fallback: string
  /** The player's own tiers, easiest first. */
  tiers: string[] | null
  /** Tiers these replaced, oldest first, each with the date they were replaced. */
  pastTiers: { tiers: string[]; until: string }[]
  /** The tier it is prepared at unless another is chosen, 1 to 9. Named before tiers were. */
  target: number
  catalogId: string | null
  archived: boolean
  createdAt: number
  /** Highest tier whose suggestion was declined. */
  declinedTarget: number
  /** Set when mastery was earned but there was no room for the cantrip yet. */
  eligibleOn: string | null
  /** The mastery question stays quiet until this date. */
  askAfter: string | null
  /** Set while this is a cantrip instead. Its id, history and settings stay here. */
  learned: { minimum: string; on: string } | null
  goal: Goal | null
  /** Something to hold off from all day, instead of something to do. */
  ward: boolean
  /** Weekdays it is prepared on by itself, 0 for Sunday. Usually none. On trial: see game/repeats.ts. */
  repeat: number[]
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
  /** What casting it gave, so it stays the same if the numbers or its tier change. Absent on a cast from before tiers gave more. */
  xp?: number
  /** The due date this cast met. Undoing the cast puts it back on the spell. */
  due?: string
  /** What a session of a multi-day spell added, in the goal's unit. */
  amount?: number
  /** Set on a ward. Its `done` means it held. */
  ward?: boolean
  /** A ward marked held the day after. */
  late?: boolean
  /** The player closed the question about whether this ward held. */
  closed?: boolean
  /** Put here by a repeat, not by the player. */
  repeat?: boolean
  /** The ready-made campaign it was prepared for, from when there were some. */
  runId?: string
  /** Which step of that campaign's plan it is. It has no spell in the Spellbook. */
  step?: string
  /** The kind word it was cast with, kept so it doesn't change. On trial: see game/cheers.ts. */
  cheer?: string
}

export interface CantripRecord extends Done {
  cantripId: string
  name: string
  /** How many times it was cast that day, when more than once. */
  times?: number
}

/** Something done without a slot. Nothing makes these now: they are side quests, quest tasks and things logged with "Also done", from before those were taken out. */
export interface Extra {
  id: string
  name: string
  spellId: string | null
  /** The quest it was a task of. */
  questId?: string
}

export interface Day {
  date: string
  items: Item[]
  cantrips: CantripRecord[]
  extras: Extra[]
  /** Set once something was prepared on this day for the next one, which gave XP. */
  ahead?: boolean
  /** Ids of the items that made this a finished day. It stays one while they are all done, whatever is added later. */
  finishedWith?: string[]
  /** Set on a rest day. `aside` is what was prepared and not yet done when it was chosen, for if it is undone. */
  rest?: { aside: Item[] }
}

export interface Enrollment {
  /** A catalog id, or a spell's own id once it has been learned. */
  cantripId: string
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

/** Optional abilities a level can offer. Saves hold these, so an id keeps its first name: 'ladders' is Custom tiers and 'goals' is Multi-day spells. */
export type AbilityId =
  | 'records'
  | 'mastery'
  | 'ladders'
  | 'goals'
  | 'interest'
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

/** A named list of activities: a combination, or one of the player's collections. Saves hold those under `books`. */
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

/** Something finished for good. Kept even when what earned it is deleted. */
export interface Accomplishment {
  id: string
  kind: 'goal' | 'challenge' | 'campaign' | 'book' | 'quest' | 'run'
  sourceId: string
  name: string
  date: string
  /** What finishing it gave. Absent on a challenge or book, and on anything finished when all gave the same. */
  xp?: number
}

export interface Signature {
  spellId: string
  /** Which emblem it wears. */
  art: number
}

/** A higher tier the player has earned. It stays earned. */
export interface Earned {
  catalogId: string
  on: string
  /** Whether the player has answered the offer to add it. */
  answered: boolean
  /** Opened by saying they could already do it, not by practice. */
  said?: boolean
}

/** A book opened on the skill tree. Named for when gold bought books, and saves hold it. */
export interface Bought {
  bookId: string
  /** Gold paid, from when gold bought books. Kept so gold can be worked out again. */
  price: number
  /** Skill points paid. Books bought with gold have none, so they cost no points. */
  points?: number
  on: string
}

/*
 * Kept from quests and campaigns, which were taken out on 2026-12-28 for now. Nothing in the app
 * changes these. A save holds on to them so its history keeps its names and XP, and so they are
 * still there if quests or campaigns come back. See docs/DECISIONS.md, "Quests and campaigns are out for now".
 */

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

/** The one side quest taken on. */
export interface SideQuest {
  id: string
  name: string
  doneOn: string | null
}

export interface QuestTask {
  id: string
  name: string
  doneOn: string | null
}

export interface QuestGroup {
  id: string
  /** Such as the person a gift is for. Empty when the quest has only one list. */
  name: string
  tasks: QuestTask[]
}

/** Something done once that takes more than one task. */
export interface Quest {
  id: string
  name: string
  startedOn: string
  groups: QuestGroup[]
  /** Set aside, so it isn't on today until the player brings it back. */
  aside: boolean
  doneOn: string | null
}

/** A ready-made campaign the player started. */
export interface CampaignRun {
  id: string
  campaignId: string
  name: string
  /** What a month is for. Null for a plan, whose steps aren't in the Spellbook. */
  spellId: string | null
  /** Easier versions of that spell it was for before the player moved up. */
  earlier: string[]
  startsOn: string
  /** The last day of a month. A plan takes as long as it takes. */
  endsOn: string | null
  /** The latest date it has prepared something for, so a date is only filled once. */
  filledFor: string | null
  /** Steps of a plan the player left out. */
  skipped: string[]
  doneOn: string | null
  /** Set when the player ended it early. It stays, so the history keeps its name. */
  leftOn: string | null
}

/** Something the app told the player, kept so it can be found again. On trial: see game/messages.ts. */
export interface Message {
  id: string
  on: string
  /** Kept from when a tip could still be open. Nothing reads it. */
  closed: boolean
}

/** A notification the player asked for. See game/reminders.ts. */
export interface Reminder {
  id: string
  /** On the player's own clock, such as "08:00". */
  time: string
  /** Weekdays it goes, 0 for Sunday. */
  days: number[]
  on: boolean
  /** The player's own words. Empty for a line about the day. */
  text: string
  /** Whether that line may name spells, which show on a lock screen. */
  names: boolean
}

/** What the character card is framed with. It only changes how the card looks. */
export type FrameId = 'metal' | 'book' | 'astrolabe'

export interface GameState {
  version: 2
  onboarded: boolean
  today: string
  enrolledOn: string
  spells: Spell[]
  cantrips: Enrollment[]
  /** Ids of the player's cantrips, on or off. Ones learned from a spell are kept on the spell. */
  savedCantrips: string[]
  /** Cantrips the player wrote. How often each can be cast is in `castLimits`. */
  writtenCantrips: { id: string; name: string }[]
  /** How many times a day each cantrip can be cast, where the player has said. The rest follow the catalog. */
  castLimits: Record<string, number>
  days: Record<string, Day>
  xp: number
  /** Which balance `xp` was earned under. */
  balance: number
  /** First date whose record was paid under this balance. The XP log can't itemize anything before it. */
  xpFrom: string
  /** The level the player has claimed, never above what `xp` reaches. Only undoing something from today can lower it. */
  level: number
  levelLog: { level: number; date: string }[]
  /** Highest level ever claimed. One an undo took back returns without being claimed again. */
  seenLevel: number
  preferredLimit: number | null
  concentration: Concentration | null
  /** Answers to ability offers. An ability not listed hasn't been answered. */
  abilities: Partial<Record<AbilityId, 'on' | 'off'>>
  interest: InterestId | null
  combinations: Collection[]
  books: Collection[]
  challenges: ChallengeRun[]
  campaigns: Campaign[]
  accomplishments: Accomplishment[]
  signature: Signature | null
  earned: Earned[]
  bought: Bought[]
  /** Kept, and never changed: see CampaignRun, Quest and SideQuest. `campaigns` above is too. */
  sideQuest: SideQuest | null
  quests: Quest[]
  runs: CampaignRun[]
  /** The highest milestone of each kind the player has seen and closed. On trial: see game/milestones.ts. */
  milestones: { spells: number; days: number }
  messages: Message[]
  reminders: Reminder[]
  /** `southern` is kept from the quest board. Nothing uses it. */
  settings: { reduceMotion: boolean; vibrate: boolean; sound: boolean; holdToCast: boolean; frame: FrameId; southern: boolean; foldCantrips: boolean }
  /** For testing: how many days ahead of the real date the app is. Never on a real save. */
  debugDays?: number
}
