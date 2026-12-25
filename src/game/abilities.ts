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
    about: 'See your longest run of weeks, highest target and total practice for each activity, here on your Character screen.',
  },
  {
    id: 'mastery',
    level: 7,
    name: 'Mastery review',
    about: 'When you have practised a repeating spell for a while, a question here asks whether it still takes effort to start. If it doesn’t, you can learn it as a cantrip.',
  },
  {
    id: 'ladders',
    level: 8,
    name: 'Custom ladders',
    about: 'Give any spell of your own up to nine difficulty tiers, like Reading and Walking have. Set them when you edit a spell.',
  },
]

export const abilityOn = (state: GameState, id: AbilityId) => state.abilities[id] === 'on'

/** Abilities the player's level has reached, whether or not they are on. */
export const eligibleAbilities = (state: GameState) => ABILITIES.filter((a) => a.level <= state.level)

/** The next ability the player hasn't answered yet. One at a time, lowest level first. */
export const offeredAbility = (state: GameState): Ability | null =>
  eligibleAbilities(state).find((a) => state.abilities[a.id] === undefined) ?? null
