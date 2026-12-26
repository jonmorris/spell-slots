import type { CampaignPlan } from './campaign-kinds'

export interface MapRow {
  /** The part of the campaign that starts here, if it has parts. */
  part?: string
  /** Days, from 1. */
  days: number[]
}

/** The most stops in a row that can still be tapped on a small phone. */
const WIDEST = 7

/** Lays a plan's days out in rows. Each part starts a row of its own. */
export function mapRows(length: number, parts: CampaignPlan['parts'] = []): MapRow[] {
  const wide = parts.length === 0 && length <= WIDEST ? 4 : WIDEST
  const rows: MapRow[] = []
  for (let day = 1; day <= length; day++) {
    const part = parts.find((p) => p.from === day)?.name
    const row = rows[rows.length - 1]
    if (!row || part !== undefined || row.days.length === wide) rows.push({ part, days: [day] })
    else row.days.push(day)
  }
  return rows
}
