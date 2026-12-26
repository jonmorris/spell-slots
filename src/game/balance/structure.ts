import { ABILITIES } from '../abilities'
import { POINT_BOOKS } from '../books'
import { READY_CAMPAIGNS } from '../campaigns'
import { CHALLENGES } from '../challenges'
import { BOOKS, CANTRIPS, HIGHER, SPELLS, type CatalogEntry } from '../catalog'
import { LEVELS, MAX_LEVEL, XP, tierXp } from '../config'
import { INTERESTS, VARIATIONS } from '../interests'
import { isEligible } from '../mastery'
import { SIDE_QUESTS } from '../sidequests'
import { makeSpell } from '../state'
import { tierOf, tiersAbove } from '../tiers'
import { branchOf, isWard } from '../tree'
import type { GameState } from '../types'

const TREE: CatalogEntry[] = [...SPELLS, ...HIGHER, ...POINT_BOOKS.flatMap((b) => b.spells)]
const HIGHEST_TIER = Math.max(...TREE.map((e) => tierOf(e.id)))
const twice = (list: string[]) => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))]

/** Parts of the catalog and levels that contradict each other. Each one is a mistake, whatever the numbers should be. */
export function broken(): string[] {
  const out: string[] = []
  const ids = [...TREE, ...CANTRIPS].map((e) => e.id)
  for (const id of twice(ids)) out.push(`“${id}” is in the catalog twice`)
  for (const name of twice([...[...TREE, ...CANTRIPS].map((e) => e.name), ...SIDE_QUESTS])) out.push(`Two things are called “${name}”`)
  for (const e of HIGHER) {
    if (!TREE.some((s) => s.id === e.needs.spell)) out.push(`“${e.name}” is earned from a spell that isn’t there, so nobody can get it`)
    if (!branchOf(e.id)) out.push(`“${e.name}” isn’t on any branch`)
  }
  for (const b of POINT_BOOKS) {
    if (!BOOKS.some((s) => s.id === b.branch)) out.push(`The book ${b.name} is on a branch that isn’t there`)
    if (b.level > MAX_LEVEL) out.push(`The book ${b.name} needs a level nobody can reach`)
  }
  if (POINT_BOOKS.reduce((sum, b) => sum + b.points, 0) > MAX_LEVEL - 1) out.push('There aren’t enough skill points to open every book')
  for (let tier = 2; tier <= HIGHEST_TIER; tier++) if (tierXp(tier) <= tierXp(tier - 1)) out.push(`Tier ${tier} gives no more XP than tier ${tier - 1}`)
  if (XP.cantrip >= XP.spell) out.push('A cantrip gives as much as a spell, which costs a slot')
  LEVELS.slice(1).forEach((l, i) => {
    const before = LEVELS[i]
    if (l.xp <= before.xp) out.push(`Level ${l.level} needs no more XP than level ${before.level}`)
    if (l.slots < before.slots || l.cantrips < before.cantrips) out.push(`Level ${l.level} takes something away`)
  })
  for (const c of READY_CAMPAIGNS) {
    if (c.kind === 'month' && c.catalogId && !SPELLS.some((e) => e.id === c.catalogId)) out.push(`${c.name} is for “${c.catalogId}”, which not everyone has`)
    if (c.kind === 'plan') for (const id of twice(c.days.flat().map((s) => s.id))) out.push(`${c.name} has the step “${id}” twice`)
  }
  for (const a of ABILITIES) if (a.level > MAX_LEVEL) out.push(`${a.name} needs a level nobody can reach`)
  if (CANTRIPS.length < LEVELS[MAX_LEVEL - 1].cantrips) out.push('There are fewer cantrips than someone can know')
  return out
}

/** Taken out of the catalog, but still counted for anyone who has a copy. */
const RETIRED_SPELLS = ['lesson']

/** Rewards that do nothing, or that point to something the app no longer has. */
export function deadRewards(): string[] {
  const code = appCode().filter(([path]) => path.includes('/components/')).map(([, text]) => text).join('\n')
  return [
    ...ABILITIES.filter((a) => !code.includes(`abilityOn(state, '${a.id}')`)).map((a) => `${a.name}, at level ${a.level}, doesn’t show or change anything`),
    ...INTERESTS.flatMap((i) => i.related
      .filter((id) => !RETIRED_SPELLS.includes(id) && !TREE.some((e) => e.id === id))
      .map((id) => `The ${i.name} specialization counts “${id}”, which isn’t in the catalog`)),
    ...INTERESTS.filter((i) => !CHALLENGES.some((c) => c.interest === i.id)).map((i) => `The ${i.name} specialization has no challenge`),
  ]
}

/** Specialization spells that are also in a book that costs a point. */
export const freeBookSpells = () =>
  VARIATIONS.flatMap((v) => POINT_BOOKS.filter((b) => b.spells.some((s) => s.id === v.id)).map((b) => ({ name: v.name, book: b.name })))

const themed = new Set(INTERESTS.flatMap((i) => [...i.related.flatMap((id) => [id, ...tiersAbove(id)]), ...i.variations.map((v) => v.id)]))

export interface Kind {
  name: string
  total: number
  /** How many of them each rule reaches. */
  onTree: number
  leadsOn: number
  tierXp: number
  themed: number
  becomesCantrip: number
}

/** Which rules reach which kinds of thing. A row of zeros is something a rule forgot. */
export function coverage(): Kind[] {
  const wards = (list: CatalogEntry[], ward: boolean) => list.filter((e) => isWard(e.id) === ward)
  const inBooks = POINT_BOOKS.flatMap((b) => b.spells)
  const kind = (name: string, list: CatalogEntry[], cantrip = false): Kind => {
    const count = (test: (e: CatalogEntry) => boolean) => list.filter(test).length
    const practiced = (e: CatalogEntry) => makeSpell({ name: e.name, catalogId: e.id, ward: isWard(e.id), eligibleOn: '2026-01-01' })
    return {
      name,
      total: list.length,
      onTree: count((e) => branchOf(e.id) !== null),
      leadsOn: count((e) => HIGHER.some((h) => h.needs.spell === e.id)),
      tierXp: cantrip ? 0 : count((e) => tierXp(tierOf(e.id)) > tierXp(1)),
      themed: cantrip ? 0 : count((e) => themed.has(e.id)),
      becomesCantrip: cantrip ? 0 : count((e) => isEligible({} as GameState, practiced(e))),
    }
  }
  return [
    kind('Starter spells', wards(SPELLS, false)),
    kind('Harder spells', wards(HIGHER, false)),
    kind('Spells in books', wards(inBooks, false)),
    kind('Starter wards', wards(SPELLS, true)),
    kind('Harder wards', wards(HIGHER, true)),
    kind('Wards in books', wards(inBooks, true)),
    kind('Specialization spells', VARIATIONS),
    kind('Cantrips', CANTRIPS, true),
  ]
}

export interface BranchSize {
  name: string
  starters: number
  harder: number
  books: number
  inBooks: number
  total: number
  /** Starter spells that never lead to a harder one, and those that stop at tier 2. */
  noNext: string[]
  stopsAtTwo: string[]
  themed: number
}

export const branches = (): BranchSize[] =>
  BOOKS.map((book) => {
    const above = book.spells.map((s) => ({ name: s.name, tiers: tiersAbove(s.id) }))
    const books = POINT_BOOKS.filter((b) => b.branch === book.id)
    const inBooks = books.flatMap((b) => b.spells)
    const all = [...book.spells.map((s) => s.id), ...above.flatMap((a) => a.tiers), ...inBooks.map((s) => s.id)]
    return {
      name: book.name,
      starters: book.spells.length,
      harder: above.flatMap((a) => a.tiers).length,
      books: books.length,
      inBooks: inBooks.length,
      total: all.length,
      noNext: above.filter((a) => a.tiers.length === 0).map((a) => a.name),
      stopsAtTwo: above.filter((a) => a.tiers.length === 1).map((a) => a.name),
      themed: all.filter((id) => themed.has(id)).length,
    }
  })

export interface LevelGift {
  level: number
  gives: string[]
  /** Skill points earned by now that no book is left to spend on. */
  sparePoints: number
}

/** What each level brings, apart from a skill point and a nicer frame. */
export function levelGifts(): LevelGift[] {
  const cost = POINT_BOOKS.reduce((sum, b) => sum + b.points, 0)
  return LEVELS.slice(1).map((l, i) => {
    const before = LEVELS[i]
    const books = POINT_BOOKS.filter((b) => b.level === l.level)
    return {
      level: l.level,
      gives: [
        ...(l.slots > before.slots ? ['a slot'] : []),
        ...(l.cantrips > before.cantrips ? ['a cantrip'] : []),
        ...ABILITIES.filter((a) => a.level === l.level).map((a) => a.name),
        ...(books.length ? [`can open ${books.map((b) => b.name).join(' and ')}`] : []),
      ],
      sparePoints: Math.max(0, l.level - 1 - cost),
    }
  })
}

/** Casts it takes to earn every harder spell there is. */
export const castsToEarnAll = () => HIGHER.reduce((sum, e) => sum + e.needs.times, 0)

/** The app's own code by file, without tests or this check. */
function appCode(): [string, string][] {
  const files = import.meta.glob<string>('../../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })
  return Object.entries(files).filter(([path]) => !path.includes('.test.') && !path.startsWith('./') && !path.includes('/balance/'))
}

/** Things the rules define that nothing else in the app uses. */
export function unused(): string[] {
  const app = appCode()
  const text = app.map(([, code]) => code).join('\n')
  return app
    .filter(([path]) => /^\.\.\/[^/]+$/.test(path))
    .flatMap(([, code]) => [...code.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]))
    .filter((name) => text.match(new RegExp(`\\b${name}\\b`, 'g'))!.length === 1)
}
