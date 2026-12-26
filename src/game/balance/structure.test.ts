import { expect, it } from 'vitest'
import { MAX_LEVEL } from '../config'
import { daysToLevels } from './players'
import { TARGETS } from './report'
import { broken, deadRewards } from './structure'

it('has a catalog and levels that agree with each other', () => {
  expect(broken()).toEqual([])
})

it('gives a reward that works at every level that has one', () => {
  expect(deadRewards()).toEqual([])
})

it.each(TARGETS)('$player.name: level 20 takes $from to $to days', ({ player, from, to }) => {
  const days = daysToLevels(player)[MAX_LEVEL - 1]
  expect(days).toBeGreaterThanOrEqual(from)
  expect(days).toBeLessThanOrEqual(to)
}, 30_000)
