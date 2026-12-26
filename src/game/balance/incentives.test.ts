import { expect, it } from 'vitest'
import { WAITING, planProblems, tricks } from './incentives'

/* Each problem is a sentence, so a failure says what is wrong. `npm run balance` shows everything. */

it('rewards casting more, and finishing a plan over leaving part of a bigger one', () => {
  expect(planProblems()).toEqual([])
})

it('has no trick that pays better than ordinary days, except those waiting for a decision', () => {
  const pays = tricks().filter((t) => t.trick > t.ordinary)
  expect(pays.map((t) => t.id).sort()).toEqual([...WAITING].sort())
})
