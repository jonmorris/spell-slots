/** Reads what a device asks for. Anyone can call the server, so nothing is taken on trust. */

import type { SendTime } from '../src/game/sendTimes'

export interface Subscription {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

export interface Plan {
  /** The server's key the address was made for. */
  key: string
  subscription: Subscription
  zone: string
  times: SendTime[]
}

/** The push services of the browsers. Without this, the server could be made to call any address. */
const PUSH_SERVICES = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/]

const MOST_TIMES = 10
const isText = (value: unknown, most: number): value is string => typeof value === 'string' && value.length > 0 && value.length <= most

export function isEndpoint(value: unknown): value is string {
  if (!isText(value, 1000)) return false
  try {
    const { protocol, hostname, port, username } = new URL(value)
    return protocol === 'https:' && !port && !username && PUSH_SERVICES.some((service) => service.test(hostname))
  } catch {
    return false
  }
}

function isZone(value: unknown): value is string {
  if (!isText(value, 64)) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

function readTime(value: unknown): SendTime | null {
  const { id, time, days, skip } = (value ?? {}) as Partial<SendTime>
  const whole =
    isText(id, 64) &&
    typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) &&
    Array.isArray(days) && days.length > 0 && days.length <= 7 && days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) &&
    Array.isArray(skip) && skip.length <= 2 && skip.every((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
  // Copied field by field, so nothing else that was sent along is stored.
  return whole ? { id, time, days, skip } : null
}

/** Null unless all of it makes sense. */
export function readPlan(value: unknown): Plan | null {
  const { subscription, key, zone, times } = (value ?? {}) as Partial<Plan>
  if (!subscription || !isEndpoint(subscription.endpoint) || !isZone(zone)) return null
  const { p256dh, auth } = subscription.keys ?? {}
  if (!/^[\w-]{86,88}=?$/.test(String(p256dh)) || !/^[\w-]{22}={0,2}$/.test(String(auth))) return null
  if (!isText(key, 100)) return null
  if (!Array.isArray(times) || times.length === 0 || times.length > MOST_TIMES) return null
  const read = times.map(readTime)
  if (read.some((t) => t === null)) return null
  return { subscription: { endpoint: subscription.endpoint, keys: { p256dh: String(p256dh), auth: String(auth) } }, key, zone, times: read as SendTime[] }
}
