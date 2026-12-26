import { START, readPlace } from './place'

describe('the place a refresh comes back to', () => {
  it('is the saved section and page', () => {
    const place = { ...START, tab: 'spellbook', shelf: 'tree' }
    expect(readPlace(JSON.stringify(place))).toEqual(place)
  })

  it('is the start when nothing usable is saved', () => {
    for (const saved of [null, 'null', 'not json', '[]', '"today"']) expect(readPlace(saved)).toEqual(START)
  })

  it('leaves out pages this version does not have', () => {
    expect(readPlace('{"tab":"character","page":"library","other":1}')).toEqual({ ...START, tab: 'character' })
  })
})
