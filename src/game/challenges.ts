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
  { id: 'ten-knowledge', name: 'Ten knowledge spells', about: 'Cast 10 Knowledge spells. The wards “No social media” and “No news” count too.', count: 'times', milestones: [3, 6, 10], interest: 'knowledge' },
  { id: 'ten-fitness', name: 'Ten fitness spells', about: 'Cast 10 Fitness spells. Strength spells count too, and so do the wards “No alcohol” and “No sugar”.', count: 'times', milestones: [3, 6, 10], interest: 'fitness' },
  { id: 'ten-creativity', name: 'Ten creative spells', about: 'Cast 10 Creativity spells.', count: 'times', milestones: [3, 6, 10], interest: 'creativity' },
  { id: 'fifty-castings', name: 'Fifty castings', about: 'Cast the same spell on 50 different days.', count: 'times', milestones: [10, 25, 50] },
  { id: 'hundred-castings', name: 'A hundred castings', about: 'Cast the same spell on 100 different days.', count: 'times', milestones: [25, 50, 75, 100] },
  { id: 'year-of-weeks', name: 'A year of weeks', about: 'Cast the same spell in 52 different weeks. They don’t have to be in a row.', count: 'weeks', milestones: [13, 26, 39, 52] },
]

export const challengeById = (id: string) => CHALLENGES.find((c) => c.id === id)
