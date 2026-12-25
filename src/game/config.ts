/** Balance values. Raise the version when XP or thresholds change, so saves are carried over. */
export const CONFIG_VERSION = 2
export const MAX_LEVEL = 20

/** What completing one of each thing gives. */
export const XP = { spell: 10, cantrip: 2, extra: 2, finish: 20 }

export interface Level {
  level: number
  slots: number
  cantrips: number
  xp: number
}

// [level, slots, known cantrips, total XP]
const ROWS: [number, number, number, number][] = [
  [1, 1, 2, 0], [2, 2, 2, 30], [3, 3, 2, 80], [4, 3, 3, 200], [5, 4, 3, 420],
  [6, 4, 3, 700], [7, 4, 3, 1100], [8, 4, 3, 1650], [9, 4, 3, 2550], [10, 5, 4, 3500],
  [11, 5, 4, 4650], [12, 5, 4, 5800], [13, 5, 4, 7000], [14, 5, 4, 8150], [15, 5, 5, 9300],
  [16, 5, 5, 10500], [17, 5, 5, 13050], [18, 5, 5, 15250], [19, 5, 5, 17600], [20, 5, 5, 20000],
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

export function rankFor(level: number): string {
  if (level >= 17) return 'Archmage'
  if (level >= 11) return 'Magus'
  if (level >= 5) return 'Adept'
  return 'Apprentice'
}

/** Difficulty suggestions start here, after this many completions at one target. */
export const SUGGEST_LEVEL = 3
export const SUGGEST_AFTER = 3

export const MAX_TIERS = 9

export type LadderId = 'reading' | 'walking'

export const LADDERS: Record<LadderId, { name: string; targets: string[] }> = {
  reading: {
    name: 'Reading',
    targets: [2, 5, 10, 15, 20, 25, 30, 40, 50].map((n) => `${n} pages`),
  },
  walking: {
    name: 'Walking',
    targets: [10, 15, 20, 25, 30, 40, 50, 60, 75].map((n) => `${n} minutes`),
  },
}
