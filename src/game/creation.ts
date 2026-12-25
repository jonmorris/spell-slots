/** Character creation: the classes, the starter habits, and how a build is rolled. */
import { slotsForLevel } from './rules'
import type { Tier } from './types'

export type ClassId =
  | 'cleric'
  | 'wizard'
  | 'druid'
  | 'custom'
  | 'paladin' | 'necromancer' | 'witch' | 'bard' | 'warlock' | 'sorcerer'

export interface CharacterClass {
  id: ClassId
  icon: string
  name: string
  pitch: string
  premium: boolean
  /** The two colours the whole app takes on. Tier colours never change. */
  theme: Theme
  /** Entirely decorative. No rule reads these. */
  stats: [label: string, value: string][]
}

export interface Theme {
  brand: string
  brand2: string
}

export const CLASSES: CharacterClass[] = [
  {
    id: 'wizard',
    icon: '🧙',
    name: 'Wizard',
    pitch: 'Vast arcane knowledge. Cannot find their keys.',
    premium: false,
    theme: { brand: '#3b82f6', brand2: '#22d3ee' },
    stats: [['INT', 'Has 40 tabs open'], ['WIS', 'Pending'], ['STR', 'Lifts one book at a time']],
  },
  {
    id: 'cleric',
    icon: '🕯️',
    name: 'Cleric',
    pitch: 'Tends to everyone. Has not eaten lunch.',
    premium: false,
    theme: { brand: '#e5484d', brand2: '#f59e0b' },
    stats: [['WIS', 'Gives great advice'], ['CHA', 'Remembers birthdays'], ['CON', 'Running on devotion and toast']],
  },
  {
    id: 'druid',
    icon: '🌿',
    name: 'Druid',
    pitch: 'At one with the wild. The wild is a small park.',
    premium: false,
    theme: { brand: '#22a35a', brand2: '#a3e635' },
    stats: [['WIS', 'Knows which way is outside'], ['DEX', 'Steps over the roots'], ['CHA', 'Great with dogs']],
  },
  {
    id: 'paladin',
    icon: '🛋️',
    name: 'Couch Paladin',
    pitch: 'Sworn to a sacred oath: get up. Eventually.',
    premium: true,
    theme: { brand: '#d4a017', brand2: '#fde047' },
    stats: [['STR', 'Opens most jars'], ['DEX', 'Retrieves the remote by foot'], ['WIS', 'Knows the couch is a trap']],
  },
  {
    id: 'necromancer',
    icon: '📬',
    name: 'Inbox Necromancer',
    pitch: 'Raises email threads that have been dead since spring.',
    premium: true,
    theme: { brand: '#65a30d', brand2: '#8b5cf6' },
    stats: [['INT', '4,012 unread'], ['CHA', '"Just circling back!"'], ['CON', 'Survives on reheated coffee']],
  },
  {
    id: 'witch',
    icon: '🪴',
    name: 'Houseplant Witch',
    pitch: 'One with nature. Nature has asked for some space.',
    premium: true,
    theme: { brand: '#0d9488', brand2: '#84cc16' },
    stats: [['WIS', 'Talks to ferns'], ['CON', 'Outlived two succulents'], ['DEX', 'Waters from across the room']],
  },
  {
    id: 'bard',
    icon: '🪕',
    name: 'Unfinished Bard',
    pitch: 'Seventeen projects. Zero endings. Great openings.',
    premium: true,
    theme: { brand: '#db2777', brand2: '#fb923c' },
    stats: [['CHA', 'Devastating'], ['INT', 'Owns the course, unwatched'], ['STR', 'Carries many hobbies']],
  },
  {
    id: 'warlock',
    icon: '🌙',
    name: 'Bedtime Warlock',
    pitch: 'Made a pact with "one more episode". Regrets it nightly.',
    premium: true,
    theme: { brand: '#7c3aed', brand2: '#4f46e5' },
    stats: [['CON', 'Held together by naps'], ['INT', 'Brilliant at 1am'], ['WIS', 'Not available before noon']],
  },
  {
    id: 'sorcerer',
    icon: '🧺',
    name: 'Chore Sorcerer',
    pitch: 'Has a chair. The chair has all the clothes.',
    premium: true,
    theme: { brand: '#ea580c', brand2: '#a3a312' },
    stats: [['DEX', 'Laundry jenga'], ['STR', 'All the groceries, one trip'], ['WIS', 'Knows where nothing is']],
  },
]

export interface Habit {
  id: string
  /** The flavourful name shown on the card. */
  spell: string
  /** What you actually do. */
  habit: string
  tier: 0 | 1
  /** Classes this is recommended to. Recommendation only: anyone can take it. */
  favoured: ClassId[]
}

export const HABITS: Habit[] = [
  { id: 'water', spell: 'Create Water', habit: 'Drink a glass of water', tier: 0, favoured: ['druid', 'wizard', 'witch', 'warlock'] },
  { id: 'bed', spell: 'Tame the Duvet', habit: 'Make the bed', tier: 0, favoured: ['cleric', 'paladin', 'sorcerer'] },
  { id: 'daylight', spell: 'Touch the Sun', habit: 'Get some daylight', tier: 0, favoured: ['druid', 'witch', 'warlock'] },
  { id: 'stretch', spell: 'Unfold', habit: 'Stretch for two minutes', tier: 0, favoured: ['cleric', 'paladin', 'necromancer'] },
  { id: 'meds', spell: 'Quaff Potion', habit: 'Take your meds or vitamins', tier: 0, favoured: [] },
  { id: 'floss', spell: 'Ward the Gums', habit: 'Floss', tier: 0, favoured: ['warlock'] },
  { id: 'dish', spell: 'Banish Mug', habit: 'Return one dish to the kitchen', tier: 0, favoured: ['sorcerer', 'necromancer'] },
  { id: 'text', spell: 'Sending', habit: 'Reply to one person', tier: 0, favoured: ['wizard', 'bard', 'necromancer'] },
  { id: 'plants', spell: 'Mercy', habit: 'Water a plant', tier: 0, favoured: ['witch'] },
  { id: 'move', spell: 'Haste', habit: 'Walk or work out', tier: 1, favoured: ['cleric', 'druid', 'paladin', 'witch'] },
  { id: 'read', spell: 'Comprehend Books', habit: 'Read for 20 minutes', tier: 1, favoured: ['wizard', 'bard', 'warlock'] },
  { id: 'inbox', spell: 'Turn Undead Threads', habit: 'Clear some email', tier: 1, favoured: ['necromancer'] },
  { id: 'tidy', spell: 'Purge the Chair', habit: 'Tidy for 15 minutes', tier: 1, favoured: ['cleric', 'wizard', 'sorcerer'] },
  { id: 'create', spell: 'Finish Something (Legendary)', habit: 'Work on your own project', tier: 1, favoured: ['bard'] },
  { id: 'winddown', spell: 'Sleep (on yourself)', habit: 'Screens off, start winding down', tier: 1, favoured: ['warlock'] },
  { id: 'cook', spell: 'Conjure Vegetable', habit: 'Cook a real meal', tier: 1, favoured: ['druid', 'sorcerer', 'witch', 'paladin'] },
]

export const MAX_STARTER_CANTRIPS = 5
/** Every new character is level 1, so this is what level 1 can hold. */
export const STARTER_ABILITY_SLOTS = slotsForLevel(1)[1]
export const NAME_LIMIT = 32

const FIRST_NAMES = ['Barnaby', 'Mildew', 'Thistle', 'Grimsby', 'Pudding', 'Morwen', 'Kevin', 'Wimble', 'Ysolde', 'Crouton']
const EPITHETS = [
  'the Mostly Awake',
  'the Unbothered',
  'of the Second Alarm',
  'the Adequately Hydrated',
  'Slayer of Tabs',
  'the Damp',
  'the Surprisingly Capable',
  'of Snooze Keep',
]

export interface CustomClass {
  title: string
  icon: string
  theme: Theme
}

export interface Character {
  name: string
  classId: ClassId
  /** Present only when `classId` is 'custom'. */
  custom?: CustomClass
}

export const CUSTOM_ICONS = ['🐉', '🦉', '🐸', '🔥', '🌊', '🌵', '👑', '🦝']
export const CUSTOM_THEMES: Theme[] = [
  { brand: '#e11d48', brand2: '#fb7185' },
  { brand: '#ea580c', brand2: '#facc15' },
  { brand: '#16a34a', brand2: '#2dd4bf' },
  { brand: '#0284c7', brand2: '#818cf8' },
  { brand: '#9333ea', brand2: '#ec4899' },
  { brand: '#64748b', brand2: '#cbd5e1' },
]

export const DEFAULT_CUSTOM: CustomClass = { title: '', icon: CUSTOM_ICONS[0], theme: CUSTOM_THEMES[0] }

export function isLocked(classId: ClassId, premium: boolean): boolean {
  if (premium) return false
  return classId === 'custom' || Boolean(classById(classId)?.premium)
}

/** What to show for a character, whether their class is built in or their own. */
export function classLook(
  character: Character,
): { name: string; icon: string; theme: Theme; stats: CharacterClass['stats'] } {
  if (character.classId === 'custom') {
    const custom = character.custom ?? DEFAULT_CUSTOM
    return { name: custom.title || 'Mystery Class', icon: custom.icon, theme: custom.theme, stats: [] }
  }
  return classById(character.classId) ?? CLASSES[0]
}

/** A habit chosen at creation, ready to become a daily ritual. */
export interface StarterSpell {
  name: string
  notes: string
  tier: Tier
}

export function classById(id: string): CharacterClass | undefined {
  return CLASSES.find((c) => c.id === id)
}

function pick<T>(list: readonly T[], rng: () => number): T {
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))]
}

export function randomName(rng: () => number = Math.random): string {
  return `${pick(FIRST_NAMES, rng)} ${pick(EPITHETS, rng)}`.slice(0, NAME_LIMIT)
}

/** Favoured habits first, otherwise in catalogue order. */
export function habitsFor(classId: ClassId, tier: 0 | 1): Habit[] {
  const ofTier = HABITS.filter((h) => h.tier === tier)
  return [
    ...ofTier.filter((h) => h.favoured.includes(classId)),
    ...ofTier.filter((h) => !h.favoured.includes(classId)),
  ]
}

export function starterSpell(habit: Habit): StarterSpell {
  return { name: habit.spell, notes: habit.habit, tier: habit.tier }
}

/** A whole character, for people who would rather not choose. */
export function rollBuild(
  rng: () => number = Math.random,
  premium = false,
): {
  name: string
  classId: ClassId
  cantrips: Habit[]
  abilities: Habit[]
} {
  const classId = pick(
    CLASSES.filter((c) => !isLocked(c.id, premium)),
    rng,
  ).id
  return {
    name: randomName(rng),
    classId,
    cantrips: habitsFor(classId, 0).slice(0, 3),
    abilities: habitsFor(classId, 1).slice(0, STARTER_ABILITY_SLOTS),
  }
}
