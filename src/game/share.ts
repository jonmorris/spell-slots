import { rankFor } from './config'
import { datesWithHigher } from './tiers'
import type { GameState } from './types'

/* A win made into a picture. The picture holds that one win and nothing else. */

export type Win =
  /** `days` is every day it was done on. It never says anything about the days between. */
  | { kind: 'days'; days: number; name: string }
  | { kind: 'level'; level: number }

/** Days something is done on before the app offers to share it. */
export const SHARE_FROM = 3

/** The longest name the picture takes. */
export const NAME_LENGTH = 80

export const daysDone = (state: GameState, id: string): number => datesWithHigher(state, id).length

/** The two lines under the picture. Without a name the first has to make sense alone. */
export function winLines(win: Win): { title: string; under: string } {
  if (win.kind === 'level') return { title: `Level ${win.level}`, under: rankFor(win.level) }
  return { title: win.name.trim() || 'And counting', under: '' }
}

/** What goes with the picture as text, for anyone who can't see it. It says only what the picture shows. */
export function winText(win: Win): string {
  if (win.kind === 'level') return `Level ${win.level}, ${rankFor(win.level)}, in Spell Slots`
  const name = win.name.trim()
  return name ? `${win.days} days: ${name}` : `${win.days} days and counting`
}

export const winFile = (win: Win): string => `spell-slots-${win.kind === 'level' ? `level-${win.level}` : `${win.days}-days`}.png`

export interface Ring {
  radius: number
  stars: number
}

const STAR_SIZES = [30, 25, 20, 16, 13, 10, 8, 6]

/**
 * One star for each day, in rings around the number. Each ring is evenly spaced however
 * many stars it has, so the picture never looks like it has a hole in it.
 */
export function starRings(days: number, inner: number, outer: number): { size: number; rings: Ring[] } {
  for (const size of STAR_SIZES) {
    const gap = size * 2.6
    const radii = Array.from({ length: Math.floor((outer - inner) / gap) + 1 }, (_, i) => inner + i * gap)
    const room = radii.map((r) => Math.floor((2 * Math.PI * r) / gap))
    let used = 0
    let holds = 0
    while (used < radii.length && holds < days) holds += room[used++]
    const last = size === STAR_SIZES[STAR_SIZES.length - 1]
    if (holds < days && !last) continue

    // Shared out by how much room each ring has, and what is over goes to the outside.
    const stars = Math.min(days, holds)
    let left = stars
    const rings = radii.slice(0, used).map((radius, i): Ring => {
      const here = i === used - 1 ? left : Math.min(left, Math.floor((stars * room[i]) / holds))
      left -= here
      return { radius, stars: here }
    })
    return { size, rings }
  }
  return { size: 0, rings: [] }
}

/** Breaks text into lines no wider than this. A word too long for a line is split. */
export function wrapText(text: string, width: number, measure: (text: string) => number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && measure(`${line} ${word}`) <= width) {
      line = `${line} ${word}`
      continue
    }
    if (line) lines.push(line)
    line = ''
    for (const letter of Array.from(word)) {
      if (line && measure(line + letter) > width) {
        lines.push(line)
        line = ''
      }
      line += letter
    }
  }
  return line ? [...lines, line] : lines
}
