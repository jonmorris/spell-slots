import { step, type ReadyCampaign } from './campaign-kinds'
import { homeLoop, LONG_PLANS } from './campaign-programs'
import { HOME_WEEKS, OTHER_WEEKS } from './campaign-weeks'

const LONGER: ReadyCampaign[] = [
  {
    id: 'calmer-house', kind: 'plan', name: 'A calmer house',
    about: 'One or two small jobs a day. The next day waits until you’re ready.',
    days: [
      [step('trash', 'Take out all the trash')],
      [step('entry', 'Clear the space by the front door')],
      [step('counters', 'Clear the kitchen counters')],
      [step('sheets', 'Wash the sheets')],
      [step('vacuum', 'Vacuum the living room'), step('drawer', 'Empty and sort a drawer')],
      [step('sink', 'Clean the bathroom sink'), step('mail', 'Sort the mail')],
      [step('windows', 'Open the windows for 10 minutes')],
      [step('fridge', 'Wipe down the fridge'), step('wash', 'Wash and fold some laundry')],
      [step('mirror', 'Clean the mirrors')],
      [step('shower', 'Scrub the shower or bath'), step('towels', 'Put out clean towels')],
      [step('floor', 'Mop the kitchen floor')],
      [step('dust', 'Dust one room'), step('chair', 'Put away the clothes on the chair')],
      [step('give', 'Fill one bag to give away')],
      [step('sit', 'Sit down in your favorite spot and enjoy it')],
    ],
  },
]

const MONTHS: ReadyCampaign[] = [
  {
    id: 'dry-month', kind: 'month', name: 'A dry month', catalogId: 'no-alcohol', known: { '01-01': 'Dry January' },
    about: 'One ward each day: no alcohol.',
  },
  {
    id: 'own-month', kind: 'month', name: 'A month of one thing',
    about: 'Pick a ward or spell of yours, and it is prepared each day.',
  },
]

/** Everything there is to choose from, as it is listed. Drafts, to be changed freely. An id in use stays, because saves hold it. */
export const CAMPAIGN_GROUPS: { name: string; campaigns: ReadyCampaign[] }[] = [
  { name: 'A week for your home', campaigns: [...HOME_WEEKS, homeLoop] },
  { name: 'A week for you', campaigns: OTHER_WEEKS },
  { name: 'Longer plans', campaigns: [...LONGER, ...LONG_PLANS] },
  { name: 'A month of one thing', campaigns: MONTHS },
]

export const READY_CAMPAIGNS: ReadyCampaign[] = CAMPAIGN_GROUPS.flatMap((g) => g.campaigns)
