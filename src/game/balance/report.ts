import { ABILITIES } from '../abilities'
import { LEVELS, MAX_LEVEL, XP } from '../config'
import { MASTERY } from '../mastery'
import { WAITING, cantripsADay, finishingPays, planProblems, tricks } from './incentives'
import { CANTRIPS_MOSTLY, EVERYTHING, LIGHT, PLAYERS, TWO_THIRDS, daysToLevels, type Player } from './players'
import { branches, broken, castsToEarnAll, coverage, deadRewards, freeBookSpells, levelGifts, unused } from './structure'

/** Days to the top level the owner agreed to, with the room it has before the check fails. */
export const TARGETS: { player: Player; from: number; to: number }[] = [
  { player: EVERYTHING, from: 160, to: 200 },
  { player: TWO_THIRDS, from: 240, to: 300 },
]

const months = (days: number) => `${(days / 30.4).toFixed(1).replace(/\.0$/, '')} months`
const list = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`)
const row = (cells: (string | number)[]) => `| ${cells.join(' | ')} |`
const table = (head: string[], rows: (string | number)[][]) => [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n')

/** The whole report as Markdown, worst first. */
export function report(): string {
  const speeds = PLAYERS.map((player) => ({ player, days: daysToLevels(player) }))
  const daysFor = (player: Player) => speeds.find((s) => s.player === player)!.days
  /** The day a level was reached on, or nothing if it never was. */
  const total = (player: Player): number | undefined => daysFor(player)[MAX_LEVEL - 1]
  const pays = tricks().filter((t) => t.trick > t.ordinary).sort((a, b) => b.trick / b.ordinary - a.trick / a.ordinary)
  const gifts = levelGifts()
  const sizes = branches()
  const kinds = coverage()

  const fails = [
    ...broken(),
    ...deadRewards(),
    ...planProblems(),
    ...TARGETS.filter((t) => !((total(t.player) ?? Infinity) >= t.from && (total(t.player) ?? Infinity) <= t.to)).map(
      (t) => `${t.player.name}: level ${MAX_LEVEL} takes ${total(t.player) ?? 'over 1,000'} days, not ${t.from} to ${t.to}`),
    ...pays.filter((t) => !WAITING.includes(t.id)).map((t) => `A new trick pays: ${t.name}`),
  ]

  const notes: string[] = []
  for (const t of pays) notes.push(`From level ${t.level}: ${t.name.toLowerCase()}. It gives ${t.trick.toLocaleString('en')} XP a month, and the ordinary way gives ${t.ordinary.toLocaleString('en')}.`)
  if (finishingPays() <= 0) notes.push('Finishing a small plan gives no more XP than casting the same spells from a plan that was too big.')
  const [cantripDays, lightDays] = [total(CANTRIPS_MOSTLY), total(LIGHT)]
  if (cantripDays && lightDays && cantripDays < lightDays) notes.push(`One spell a day and every cantrip three times reaches level ${MAX_LEVEL} sooner than two finished spells a day: ${cantripDays} days against ${lightDays}. At the top level, cantrips can give ${cantripsADay()} XP a day, as much as ${cantripsADay() / XP.spell} spells.`)
  const spare = gifts.find((g) => g.sparePoints > 0)
  if (spare) notes.push(`From level ${spare.level} on, skill points have nothing left to open. ${gifts[gifts.length - 1].sparePoints} of the ${MAX_LEVEL - 1} are never needed.`)
  const empty = gifts.filter((g) => g.gives.length === 0).map((g) => String(g.level))
  if (empty.length) notes.push(`Nothing new comes with level${empty.length > 1 ? 's' : ''} ${list(empty)}, apart from a skill point.`)
  const lastSlot = LEVELS.filter((l, i) => i > 0 && l.slots > LEVELS[i - 1].slots).pop()!
  if (lastSlot.level <= MAX_LEVEL / 2) notes.push(`The last new slot comes at level ${lastSlot.level}, on day ${daysFor(EVERYTHING)[lastSlot.level - 1]} of ${total(EVERYTHING)} doing everything. Later levels give mostly optional abilities.`)
  const mastery = ABILITIES.find((a) => a.id === 'mastery')!
  const [opens, ready] = [daysFor(EVERYTHING)[mastery.level - 1], MASTERY.historyDays]
  if (opens < ready) notes.push(`${mastery.name} opens on day ${opens} doing everything, but nothing can be mastered before day ${ready}.`)
  const left = kinds.filter((k) => k.themed === 0 && k.name !== 'Cantrips').map((k) => k.name.toLowerCase())
  if (left.length) notes.push(`Never counted towards a specialization: ${list(left)}.`)
  for (const b of sizes.filter((b) => b.themed > 0 && b.themed < b.total / 2)) notes.push(`${b.name}: only ${b.themed} of its ${b.total} spells count towards a specialization.`)
  const typical = [...sizes].sort((a, b) => a.total - b.total)[Math.floor(sizes.length / 2)].total
  for (const b of sizes.filter((b) => b.total < typical * 0.65)) notes.push(`${b.name} is thin: ${b.total} spells, when a typical branch has ${typical}.`)
  for (const b of sizes.filter((b) => b.noNext.length > b.starters / 2)) notes.push(`${b.name}: ${b.noNext.length} of ${b.starters} starter spells never lead to a harder one.`)
  const ends = kinds.filter((k) => k.name.includes('in books') && k.leadsOn === 0).map((k) => k.name.toLowerCase())
  if (ends.length) notes.push(`Never lead to a harder one: ${list(ends)}.`)
  const free = freeBookSpells().map((f) => `“${f.name}” (${f.book})`)
  if (free.length) notes.push(`Free with a specialization, though their book costs a skill point: ${list(free)}.`)
  if (unused().length) notes.push(`Defined in the rules but never used: ${list(unused())}.`)

  return [
    '# Balance report',
    `## Broken\n\n${fails.length ? fails.map((f) => `- ${f}`).join('\n') : 'Nothing.'}`,
    `## Worth a look, worst first\n\n${notes.map((n, i) => `${i + 1}. ${n}`).join('\n') || 'Nothing.'}`,
    `## How long levels take\n\n${table(['Player', 'What they do', 'Level 5', 'Level 10', 'Level 15', `Level ${MAX_LEVEL}`], speeds.map(({ player, days }) => [
      player.name, player.about, ...[5, 10, 15].map((l) => (days[l - 1] ? `${days[l - 1]} days` : 'never')),
      days[MAX_LEVEL - 1] ? `${days[MAX_LEVEL - 1]} days (${months(days[MAX_LEVEL - 1])})` : 'over 3 years',
    ]))}`,
    `Earning every harder spell takes ${castsToEarnAll()} casts.`,
    `## Branches\n\n${table(['Branch', 'Starter', 'Harder', 'In books', 'Total', 'No harder version', 'Stops at tier 2'], sizes.map((b) => [
      b.name, b.starters, b.harder, b.inBooks, b.total, b.noNext.length, b.stopsAtTwo.length,
    ]))}`,
    `## Which rules reach what\n\nHow many of each kind a rule applies to. A row of zeros may be something left behind. Cantrips are off the skill tree on purpose.\n\n${table(
      ['Kind', 'How many', 'On the skill tree', 'Leads to a harder one', 'Extra XP for its tier', 'Counts for a specialization', 'Can become a cantrip'],
      kinds.map((k) => [k.name, k.total, k.onTree, k.leadsOn, k.tierXp, k.themed, k.becomesCantrip]))}`,
    `## What each level brings\n\n${table(['Level', 'Doing everything', 'Two days out of three', 'Brings', 'Points with nothing to open'], gifts.map((g) => [
      g.level, `day ${daysFor(EVERYTHING)[g.level - 1]}`, `day ${daysFor(TWO_THIRDS)[g.level - 1]}`, g.gives.join(', ') || 'nothing new', g.sparePoints,
    ]))}`,
  ].join('\n\n') + '\n'
}
