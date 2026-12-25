import type { AbilityId, GameState } from './types'

export interface Ability {
  id: AbilityId
  level: number
  name: string
  /** What it does, in the words of the offer. */
  about: string
}

/** Optional abilities, in the order they are offered. None changes anything until enabled. */
export const ABILITIES: Ability[] = [
  {
    id: 'records',
    level: 6,
    name: 'Personal records',
    about: 'See your longest run of weeks, highest target and total practice for each activity, under Progress in your Spellbook.',
  },
  {
    id: 'mastery',
    level: 7,
    name: 'Mastery review',
    about: 'When you have practised a repeating spell for a while, a question in your Spellbook asks whether it still takes effort to start. If it doesn’t, you can learn it as a cantrip.',
  },
  {
    id: 'ladders',
    level: 8,
    name: 'Custom ladders',
    about: 'Give any spell of your own up to nine difficulty tiers, like Reading and Walking have. Set them when you edit a spell.',
  },
  {
    id: 'goals',
    level: 11,
    name: 'Multi-day spells',
    about: 'Give a spell something to add up to, such as 320 pages. Each session takes one slot and moves it along. Set it when you edit a spell.',
  },
  {
    id: 'interest',
    level: 12,
    name: 'Specialization',
    about: 'Choose an interest for some themed spells, a small challenge and a colour. You can switch at any time and keep your progress.',
  },
  {
    id: 'week',
    level: 13,
    name: 'Weekly planning',
    about: 'Pencil spells in for the days ahead, then confirm them when you prepare that day. You can still plan only today.',
  },
  {
    id: 'combinations',
    level: 14,
    name: 'Combinations',
    about: 'Save a sequence, such as a morning routine, and prepare it together. You see what it costs first.',
  },
  {
    id: 'books',
    level: 16,
    name: 'Custom spellbooks',
    about: 'Group your own spells and cantrips into books of your own, in the Spellbook.',
  },
  {
    id: 'challenges',
    level: 17,
    name: 'Legendary challenges',
    about: 'Take on a long challenge with one spell. There is no deadline, and you can leave at any time.',
  },
  {
    id: 'signature',
    level: 18,
    name: 'Signature spell',
    about: 'Feature a spell you have mastered on this screen, with an emblem of its own. It still costs a slot.',
  },
  {
    id: 'campaigns',
    level: 19,
    name: 'Campaigns and advanced mastery',
    about: 'Break a project into milestones with their own spells, and see how much of each spellbook you have mastered.',
  },
  {
    id: 'archmage',
    level: 20,
    name: 'Archmage record',
    about: 'Look back over everything you have done so far. Nothing resets, and it keeps growing.',
  },
]

export const abilityOn = (state: GameState, id: AbilityId) => state.abilities[id] === 'on'

/** Abilities the player's level has reached, whether or not they are on. */
export const eligibleAbilities = (state: GameState) => ABILITIES.filter((a) => a.level <= state.level)

/** The next ability the player hasn't answered yet. One at a time, lowest level first. */
export const offeredAbility = (state: GameState): Ability | null =>
  eligibleAbilities(state).find((a) => state.abilities[a.id] === undefined) ?? null
