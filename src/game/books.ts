/**
 * Ready-made spell books: a themed set to copy into your own spellbook. Adding
 * one prepares nothing, so it cannot make a day any fuller.
 */
import type { Tier } from './types'

export interface BookSpell {
  name: string
  notes: string
  tier: Tier
}

export interface SpellBook {
  id: string
  icon: string
  title: string
  pitch: string
  spells: BookSpell[]
}

const s = (tier: Tier, name: string, notes: string): BookSpell => ({ tier, name, notes })

export const SPELL_BOOKS: SpellBook[] = [
  {
    id: 'weight',
    icon: '🥕',
    title: 'The Lighter Tome',
    pitch: 'Losing weight, gently. No potions, no punishment.',
    spells: [
      s(0, 'Ward of Water', 'Have a glass of water with a meal'),
      s(0, 'Summon Greenery', 'Add a vegetable to one meal'),
      s(0, 'Seated Feast', 'Eat one meal away from a screen'),
      s(1, 'Wandering Step', 'Take a 20 minute walk'),
      s(2, 'Grand Provisioning', 'Plan and shop for a few meals'),
    ],
  },
  {
    id: 'fitness',
    icon: '🏋️',
    title: 'Manual of Mild Heroics',
    pitch: 'Working out, without announcing it to everyone.',
    spells: [
      s(0, 'Don the Armour', 'Put on workout clothes'),
      s(0, 'Unfold', 'Stretch for two minutes'),
      s(1, 'Haste', 'Walk, run or cycle for 20 minutes'),
      s(2, "Giant's Strength", 'A strength workout'),
      s(3, 'The Long March', 'A long hike, class or training session'),
    ],
  },
  {
    id: 'cleaning',
    icon: '🧽',
    title: 'Codex of Cleansing',
    pitch: 'The dishes are not going to banish themselves.',
    spells: [
      s(0, 'Banish Mug', 'Return one dish to the kitchen'),
      s(0, 'Lesser Restoration', 'Wipe one surface'),
      s(1, 'Purge the Chair', 'Put away the clothes pile'),
      s(1, 'Tidal Wave', 'Do a load of dishes or laundry'),
      s(2, 'Greater Restoration', 'Clean one room properly'),
    ],
  },
  {
    id: 'sleep',
    icon: '😴',
    title: 'Grimoire of Rest',
    pitch: 'For people who are "just checking one thing".',
    spells: [
      s(0, 'Exile the Phone', 'Charge your phone away from the bed'),
      s(0, 'Dim the Realm', 'Lower the lights in the evening'),
      s(0, 'Last Call', 'No caffeine after lunch'),
      s(1, 'Sleep (on yourself)', 'Screens off, start winding down'),
    ],
  },
  {
    id: 'focus',
    icon: '🕯️',
    title: 'Tome of Actually Doing It',
    pitch: 'For the thing you have been circling all week.',
    spells: [
      s(0, 'Scry', 'Write down the next tiny step'),
      s(0, 'Silence', 'Turn on do not disturb'),
      s(1, 'Lesser Focus', 'One timed block on the dreaded task'),
      s(2, 'Concentration', 'An hour of focused work'),
      s(3, 'Time Stop', 'Two uninterrupted hours on a big project'),
    ],
  },
]
