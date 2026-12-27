import { expect, it } from 'vitest'
import { knownFrame } from './LevelFrame'

it('shows metal to someone whose save names a frame that is not offered', () => {
  expect(['metal', 'book', 'astrolabe', 'nonsense'].map(knownFrame)).toEqual(['metal', 'metal', 'metal', 'metal'])
})
