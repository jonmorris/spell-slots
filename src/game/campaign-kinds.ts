/* What a ready-made campaign is made of. The campaigns themselves are in campaign-list.ts. */

export interface CampaignStep {
  /** Saves hold it, so it stays the same if the wording or the order changes. */
  id: string
  name: string
  /** What to do, for someone who has never done it. */
  how?: string
  /** For a day when the whole thing is too much. It counts the same. */
  smaller?: string
}

interface Base {
  id: string
  name: string
  about: string
  /** No longer offered. One already under way carries on, which it couldn't if it were deleted. */
  retired?: boolean
}
/** A stretch of a longer plan, such as a room. */
export interface CampaignPart {
  name: string
  /** Its first day, from 1. */
  from: number
}
export interface CampaignPlan extends Base {
  kind: 'plan'
  days: CampaignStep[][]
  /** Named stretches in order, which the map gives a row each. Without them it is rows of a week. */
  parts?: CampaignPart[]
  /** What one of its days is called, when it isn't done daily. */
  unit?: 'Day' | 'Run' | 'Session' | 'Step'
}
export interface CampaignMonth extends Base {
  kind: 'month'
  /** The catalog spell it is for. Without one, the player picks from their own. */
  catalogId?: string
  /** What a certain month of it is known as, by the date it starts on. */
  known?: Record<string, string>
}
export type ReadyCampaign = CampaignPlan | CampaignMonth

export const step = (id: string, name: string, how?: string, smaller?: string): CampaignStep => ({ id, name, how, smaller })
