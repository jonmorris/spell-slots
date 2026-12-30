import { describe, expect, it } from 'vitest'
import { nextSend, timeIn, type SendTime } from './sendTimes'

const DAILY = [0, 1, 2, 3, 4, 5, 6]
const at = (id: string, time: string, more: Partial<SendTime> = {}): SendTime => ({ id, time, days: DAILY, skip: [], ...more })
const utc = (text: string) => Date.parse(`${text}:00Z`)
const NY = 'America/New_York'

describe('when a local time happens', () => {
  it('follows the zone, summer and winter', () => {
    expect(timeIn(NY, '2027-01-10', '08:00')).toBe(utc('2027-01-10T13:00'))
    expect(timeIn(NY, '2027-07-10', '08:00')).toBe(utc('2027-07-10T12:00'))
    expect(timeIn('Asia/Kolkata', '2027-07-10', '08:00')).toBe(utc('2027-07-10T02:30'))
    expect(timeIn('Pacific/Kiritimati', '2027-07-10', '08:00')).toBe(utc('2027-07-09T18:00'))
  })

  it('gets through the days the clocks change', () => {
    // 2:30 doesn't exist on March 14, 2027 in New York.
    expect(timeIn(NY, '2027-03-14', '02:30')).toBe(utc('2027-03-14T07:30'))
    expect(timeIn(NY, '2027-03-14', '08:00')).toBe(utc('2027-03-14T12:00'))
    expect(timeIn(NY, '2027-11-07', '08:00')).toBe(utc('2027-11-07T13:00'))
    expect([utc('2027-11-07T05:30'), utc('2027-11-07T06:30')]).toContain(timeIn(NY, '2027-11-07', '01:30'))
  })
})

describe('the next reminder', () => {
  const morning = at('morning', '08:00')
  const evening = at('evening', '20:00')

  it('is the first one still to come, on the player’s own date', () => {
    expect(nextSend([evening, morning], NY, utc('2027-01-10T12:59'))).toEqual({ at: utc('2027-01-10T13:00'), ids: ['morning'] })
    expect(nextSend([evening, morning], NY, utc('2027-01-10T13:00'))).toEqual({ at: utc('2027-01-11T01:00'), ids: ['evening'] })
    expect(nextSend([evening, morning], NY, utc('2027-01-11T01:00'))).toEqual({ at: utc('2027-01-11T13:00'), ids: ['morning'] })
  })

  it('sends two set for the same time together', () => {
    expect(nextSend([morning, at('pills', '08:00')], 'UTC', utc('2027-01-10T07:00'))?.ids).toEqual(['morning', 'pills'])
  })

  it('keeps to its weekdays and leaves out the days it is told to', () => {
    // January 10, 2027 is a Sunday.
    expect(nextSend([at('a', '08:00', { days: [3] })], 'UTC', utc('2027-01-10T07:00'))?.at).toBe(utc('2027-01-13T08:00'))
    expect(nextSend([at('a', '08:00', { skip: ['2027-01-10', '2027-01-11'] })], 'UTC', utc('2027-01-10T07:00'))?.at).toBe(utc('2027-01-12T08:00'))
    expect(nextSend([at('a', '08:00', { days: [0], skip: ['2027-01-10'] })], 'UTC', utc('2027-01-10T07:00'))?.at).toBe(utc('2027-01-17T08:00'))
    expect(nextSend([], 'UTC', 0)).toBeNull()
  })
})
