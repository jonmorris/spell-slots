import { expect, it } from 'vitest'
import { cantripById, CANTRIPS } from '../game/catalog'
import { PICTURED } from './CantripPicture'

it('has a picture for every starter cantrip', () => {
  expect(CANTRIPS.map((c) => c.id).filter((id) => !PICTURED.includes(id))).toEqual([])
})

it('has none for a cantrip that is gone', () => {
  expect(PICTURED.filter((id) => !cantripById(id))).toEqual([])
})
