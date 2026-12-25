/** Balance values from the progression spec. Versioned so later tuning is visible. */
export const CONFIG_VERSION = 1
export const MAX_LEVEL = 20
export const XP_PER_DAY = 10

export interface Level {
  level: number
  slots: number
  cantrips: number
  xp: number
}

// [level, slots, known cantrips, total XP]
const ROWS: [number, number, number, number][] = [
  [1, 1, 2, 0], [2, 2, 2, 10], [3, 3, 2, 50], [4, 3, 3, 120], [5, 4, 3, 210],
  [6, 4, 3, 300], [7, 4, 3, 420], [8, 4, 3, 600], [9, 4, 3, 900], [10, 5, 4, 1200],
  [11, 5, 4, 1500], [12, 5, 4, 1800], [13, 5, 4, 2100], [14, 5, 4, 2400], [15, 5, 5, 2700],
  [16, 5, 5, 3000], [17, 5, 5, 3650], [18, 5, 5, 4200], [19, 5, 5, 4800], [20, 5, 5, 5400],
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
