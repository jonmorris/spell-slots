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
export interface CampaignPlan extends Base {
  kind: 'plan'
  /** What to know before starting, such as when to see a doctor. */
  note?: string
  /** What each day of it is called. Day, if left out. */
  unit?: 'Day' | 'Run' | 'Session' | 'Step'
  /** Days to leave free after one is done, such as between runs. */
  gap?: number
  /** Named stretches of it, each from the day it starts on, counted from 1. */
  parts?: { name: string; from: number; needs?: string }[]
  /** Things to look up along the way. A line can start with a name of its own. */
  guide?: { title: string; lines: (string | [string, string])[] }[]
  days: CampaignStep[][]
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
