/**
 * Balance values. Raise the version only when XP already earned has to be converted. It must
 * not be raised for other level totals: a level already claimed is kept on loading, and an
 * older build still open in another tab converts any save whose version isn't its own.
 */
export const CONFIG_VERSION = 2
export const MAX_LEVEL = 20

/** What completing one of each thing gives. `spell` is for tier 1, and for a spell or ward without tiers. */
/** `ahead` is once a day, for preparing for tomorrow, however many spells that is. */
/** `extra` pays for a side quest or a quest's task, and for things logged before "Also done" was removed. */
export const XP = { spell: 10, cantrip: 2, extra: 2, finish: 20, ahead: 2 }

/** What a spell or ward gives at tiers 1, 2 and 3. Above that it stays at the last. */
export const TIER_XP = [XP.spell, 12, 15]

/** Different days a multi-day spell, a campaign or a quest has to be worked on before finishing it gives XP. */
export const FINISH_DAYS = 5

export const tierXp = (tier: number): number => TIER_XP[Math.min(Math.max(tier, 1), TIER_XP.length) - 1]

/**
 * Bonuses for a finished day, when everything prepared for it is done, and for every third one.
 * `day` has to stay below a spell, so it is never worth more than doing one more.
 */
export const BONUS = { day: 5, third: 10 }

/** How many casts of one cantrip give XP in a day. Later ones only count, so a cantrip can't out-earn a spell. */
export const PAID_CASTS = 3

/** How many side quests and quest tasks give XP in a day, all together. The rest only count, so a long list can't out-earn spells. */
export const PAID_TASKS = 3

/** The highest daily limit a cantrip can be given. Each starter cantrip's own limit is in the catalog. */
export const HIGHEST_LIMIT = 10

export interface Level {
  level: number
  slots: number
  cantrips: number
  xp: number
}

/* Filling every slot, half of them with spells that move up a tier when they can, casting
   every cantrip as often as it pays, as many quest tasks as pay, preparing for tomorrow and
   finishing every day reaches level 20 in about 165 days. cantrips.test.ts holds these totals to that. */
// [level, slots, known cantrips, total XP]
const ROWS: [number, number, number, number][] = [
  [1, 1, 2, 0], [2, 2, 2, 30], [3, 3, 2, 80], [4, 3, 3, 200], [5, 4, 3, 420],
  [6, 4, 3, 700], [7, 4, 3, 1050], [8, 4, 3, 1500], [9, 4, 3, 2050], [10, 5, 4, 2650],
  [11, 5, 4, 3400], [12, 5, 4, 4200], [13, 5, 4, 5300], [14, 6, 4, 6600], [15, 6, 5, 8250],
  [16, 6, 5, 10100], [17, 6, 5, 12100], [18, 6, 5, 14150], [19, 6, 5, 16250], [20, 6, 5, 18350],
]

export const LEVELS: Level[] = ROWS.map(([level, slots, cantrips, xp]) => ({ level, slots, cantrips, xp }))

export function levelInfo(level: number): Level {
  return LEVELS[Math.max(1, Math.min(MAX_LEVEL, level)) - 1]
}

export function levelForXp(xp: number): number {
  let level = 1
  for (const row of LEVELS) if (xp >= row.xp) level = row.level
  return level
}

const RANKS = ['Apprentice', 'Adept', 'Magus', 'Archmage']

/** Which rank a level is in, from 0. */
export function rankIndex(level: number): number {
  if (level >= 17) return 3
  if (level >= 11) return 2
  if (level >= 5) return 1
  return 0
}

export function rankFor(level: number): string {
  return RANKS[rankIndex(level)]
}

/** A harder tier is suggested after this many completions at one target. */
export const SUGGEST_AFTER = 3

/** Days a starter spell is done on before the tier above it is earned: this many for tier 2, then for tier 3. */
export const TIER_DAYS = { 2: 5, 3: 10 }

/** The highest tier that pays for this many days of practice. Custom tiers use it, since anyone can write a hard one. */
export const tierPracticed = (days: number): number => (days >= TIER_DAYS[2] + TIER_DAYS[3] ? 3 : days >= TIER_DAYS[2] ? 2 : 1)

export const MAX_TIERS = 9
