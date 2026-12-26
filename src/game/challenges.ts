import type { InterestId } from './types'

export interface Challenge {
  id: string
  name: string
  about: string
  /** What the milestones count: completions, or weeks with at least one. */
  count: 'times' | 'weeks'
  /** The last one finishes it. */
  milestones: number[]
  /** Set on the small challenge that comes with an interest. */
  interest?: InterestId
}

/* None has a deadline. */
export const CHALLENGES: Challenge[] = [
  { id: 'ten-knowledge', name: 'Ten knowledge spells', about: 'Cast Knowledge spells ten times. No social media and no news count too.', count: 'times', milestones: [3, 6, 10], interest: 'knowledge' },
  { id: 'ten-fitness', name: 'Ten fitness spells', about: 'Cast Fitness spells ten times. Strength spells, no alcohol and no sugar count too.', count: 'times', milestones: [3, 6, 10], interest: 'fitness' },
  { id: 'ten-creativity', name: 'Ten creative spells', about: 'Cast Creativity spells ten times.', count: 'times', milestones: [3, 6, 10], interest: 'creativity' },
  { id: 'fifty-castings', name: 'Fifty castings', about: 'Cast one spell on 50 different days.', count: 'times', milestones: [10, 25, 50] },
  { id: 'hundred-castings', name: 'A hundred castings', about: 'Cast one spell on 100 different days.', count: 'times', milestones: [25, 50, 75, 100] },
  { id: 'year-of-weeks', name: 'A year of weeks', about: 'Cast one spell in 52 different weeks. They don’t have to be in a row.', count: 'weeks', milestones: [13, 26, 39, 52] },
]

export const challengeById = (id: string) => CHALLENGES.find((c) => c.id === id)
