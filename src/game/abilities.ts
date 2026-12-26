import type { AbilityId, GameState } from './types'

export interface Ability {
  id: AbilityId
  level: number
  name: string
  /** One line of flavor for the offer. Settings leaves it out, so it can't be needed to follow the rest. */
  intro: string
  /** What it does, on its own. */
  about: string
}

/** Optional abilities, in the order they are offered. None changes anything until enabled. */
export const ABILITIES: Ability[] = [
  {
    id: 'records',
    level: 6,
    name: 'Personal records',
    intro: 'Every spell leaves a mark.',
    about: 'For each spell and cantrip, see your most weeks in a row, your most in a day and your total. It’s on the Progress page.',
  },
  {
    id: 'mastery',
    level: 7,
    name: 'Mastery review',
    intro: 'Some spells become second nature.',
    about: 'After you’ve practiced a spell for a while, a question in the Spellbook asks if it still takes effort to start. If it doesn’t, you can learn it as a cantrip. The first one is extra, on top of your usual cantrips.',
  },
  {
    id: 'ladders',
    level: 8,
    name: 'Custom tiers',
    intro: 'Your own spells can grow too.',
    about: 'Edit a spell to give it up to 9 tiers, easiest first. Tier 2 gives more XP after 5 days of practice, and tier 3 after 15.',
  },
  {
    id: 'combinations',
    level: 9,
    name: 'Combinations',
    intro: 'Some spells belong together.',
    about: 'Save a set, such as a morning routine, and prepare it all at once. You’ll see how many slots it needs first.',
  },
  {
    id: 'goals',
    level: 11,
    name: 'Multi-day spells',
    intro: 'Some spells take weeks.',
    about: 'Set a total when you edit a spell, such as 320 pages, and use one slot each time you work on it. Finishing one earns XP once you’ve worked on it for 5 days.',
  },
  {
    id: 'interest',
    level: 12,
    name: 'Specialization',
    intro: 'Every mage has a favorite subject.',
    about: 'Choose an interest to get themed spells, a small challenge and a color. You can switch at any time and keep your progress.',
  },
  {
    id: 'challenges',
    level: 13,
    name: 'Legendary challenges',
    intro: 'Legends take their time.',
    about: 'Take on a long challenge with one spell. There is no deadline, and you can leave at any time.',
  },
  {
    id: 'books',
    level: 16,
    name: 'Collections',
    intro: 'A good library needs its own shelves.',
    about: 'Group your spells and cantrips any way you like, then show one group at a time in the Spellbook.',
  },
  {
    id: 'signature',
    level: 18,
    name: 'Signature spell',
    intro: 'Every great mage is known for one spell.',
    about: 'Show off a spell you’ve mastered on this screen, with an emblem of its own. It uses a slot like any other.',
  },
  {
    id: 'campaigns',
    level: 19,
    name: 'Campaigns and advanced mastery',
    intro: 'Big quests go one milestone at a time.',
    about: 'Break a project into milestones with their own spells, and see how much of each book and collection you’ve mastered. Finishing a campaign earns XP once you’ve cast its spells on 5 days.',
  },
  {
    id: 'archmage',
    level: 20,
    name: 'Archmage record',
    intro: 'This is your story so far.',
    about: 'Look back over everything you’ve done. Nothing resets, and it keeps growing.',
  },
]

export const abilityOn = (state: GameState, id: AbilityId) => state.abilities[id] === 'on'

/** Abilities the player's level has reached, whether or not they are on. */
export const eligibleAbilities = (state: GameState) => ABILITIES.filter((a) => a.level <= state.level)

/** The next ability the player hasn't answered yet. One at a time, lowest level first. */
export const offeredAbility = (state: GameState): Ability | null =>
  eligibleAbilities(state).find((a) => state.abilities[a.id] === undefined) ?? null
