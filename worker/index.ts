/**
 * Sends reminders at the times people chose. It holds one record for each device: the address
 * its browser gave out for notifications, a time zone and the times. It never gets a spell, or
 * what a reminder says. Why it works this way: docs/DECISIONS.md, "Reminders".
 */

import { DurableObject } from 'cloudflare:workers'
import { buildPushPayload } from '@block65/webcrypto-web-push'
import { DAYS_KEPT, nextSend, RENEW_DAYS } from '../src/game/sendTimes'
import { isEndpoint, readPlan, type Plan, type Subscription } from './request'

interface Env {
  DEVICES: DurableObjectNamespace<Device>
  KEYS: DurableObjectNamespace<Keys>
  LIMIT: RateLimit
}

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
/** Late is worse than never: a morning reminder at noon only gets in the way. */
const LATEST = 60 * MINUTE
/** Everything about a device goes when its app hasn't been opened for this long. Settings says so. */
const KEPT = (DAYS_KEPT + RENEW_DAYS) * DAY
const RETRY = 5 * MINUTE
const TEST_EVERY = 10_000

/** The one pair of keys that proves a notification is from this server. It makes its own, so nobody has to handle them. */
export class Keys extends DurableObject<Env> {
  async pair(): Promise<JsonWebKey> {
    return this.ctx.blockConcurrencyWhile(async () => {
      const kept = await this.ctx.storage.get<JsonWebKey>('pair')
      if (kept) return kept
      const made = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
      const { kty, crv, x, y, d } = (await crypto.subtle.exportKey('jwk', made.privateKey)) as JsonWebKey
      const pair = { kty, crv, x, y, d }
      await this.ctx.storage.put('pair', pair)
      return pair
    })
  }
}

const keyPair = (env: Env) => env.KEYS.get(env.KEYS.idFromName('keys')).pair()

/** The public half, as a browser wants it. */
function publicKey({ x, y }: JsonWebKey): string {
  const bytes = (part: string) => atob(part.replaceAll('-', '+').replaceAll('_', '/'))
  return btoa(`\x04${bytes(x!)}${bytes(y!)}`).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

type Sent = 'sent' | 'gone' | 'failed'

async function push(env: Env, subscription: Subscription, id: string): Promise<Sent> {
  try {
    const pair = await keyPair(env)
    const request = await buildPushPayload(
      { data: { id }, options: { ttl: LATEST / 1000, urgency: 'high' } },
      { ...subscription, expirationTime: null },
      { subject: 'https://dailyspellslots.com', publicKey: publicKey(pair), privateKey: pair.d! },
    )
    const response = await fetch(subscription.endpoint, { ...request, redirect: 'manual' })
    if (response.ok) return 'sent'
    // The status only. The address belongs to someone's device, so it stays out of the logs.
    console.error(`A push service answered ${response.status}`)
    return response.status === 404 || response.status === 410 ? 'gone' : 'failed'
  } catch (e) {
    console.error(`A push could not be sent: ${e instanceof Error ? e.name : 'unknown'}`)
    return 'failed'
  }
}

interface Record extends Plan {
  /** When the app was last heard from. */
  seen: number
  due: { at: number; ids: string[] } | null
}

/** One device, and the timer for its next reminder. */
export class Device extends DurableObject<Env> {
  async keep(plan: Plan): Promise<void> {
    await this.plan({ ...plan, seen: Date.now(), due: null }, Date.now())
  }

  async forget(): Promise<void> {
    await this.ctx.storage.deleteAlarm()
    await this.ctx.storage.deleteAll()
  }

  async test(): Promise<Sent> {
    const record = await this.ctx.storage.get<Record>('record')
    if (!record) return 'gone'
    const last = (await this.ctx.storage.get<number>('tested')) ?? 0
    if (Date.now() - last < TEST_EVERY) return 'failed'
    await this.ctx.storage.put('tested', Date.now())
    const sent = await push(this.env, record.subscription, 'test')
    if (sent === 'gone') await this.forget()
    return sent
  }

  async alarm(): Promise<void> {
    const record = await this.ctx.storage.get<Record>('record')
    if (!record) return
    const now = Date.now()
    if (now - record.seen >= KEPT) return this.forget()
    const { due } = record
    if (due && now - due.at < LATEST) {
      const failed: string[] = []
      for (const id of due.ids) {
        const sent = await push(this.env, record.subscription, id)
        if (sent === 'gone') return this.forget()
        if (sent === 'failed') failed.push(id)
      }
      if (failed.length > 0 && now + RETRY - due.at < LATEST) {
        await this.ctx.storage.put<Record>('record', { ...record, due: { at: due.at, ids: failed } })
        return this.ctx.storage.setAlarm(now + RETRY)
      }
    }
    // From the one just sent, not from now, so one that came due during a retry still goes.
    await this.plan(record, Math.max(now - LATEST, due?.at ?? now))
  }

  /** Sets the timer for whichever comes first: the next reminder, or the day this device is forgotten. */
  private async plan(record: Record, after: number): Promise<void> {
    const due = nextSend(record.times, record.zone, after)
    await this.ctx.storage.put<Record>('record', { ...record, due })
    await this.ctx.storage.setAlarm(Math.min(due?.at ?? Infinity, record.seen + KEPT))
  }
}

const answer = (status: number, body: unknown = null) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  })

async function read(request: Request): Promise<unknown> {
  try {
    const text = await request.text()
    return text.length > 8000 ? null : JSON.parse(text)
  } catch {
    return null
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const { method } = request
    const ask = `${method} ${url.pathname}`
    // Browsers name the page that is asking, so no other site can use a visitor's browser to call this.
    const origin = request.headers.get('origin')
    if (origin && origin !== url.origin) return answer(403)

    if (ask === 'GET /api/reminders/key') return answer(200, { key: publicKey(await keyPair(env)) })
    if (!['PUT /api/reminders', 'DELETE /api/reminders', 'POST /api/reminders/test'].includes(ask)) return answer(404)

    const { success } = await env.LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? 'none' })
    if (!success) return answer(429)

    const body = await read(request)
    if (method === 'PUT') {
      const plan = readPlan(body)
      if (!plan) return answer(400)
      await env.DEVICES.get(env.DEVICES.idFromName(plan.subscription.endpoint)).keep(plan)
      return answer(204)
    }
    const endpoint = (body as { endpoint?: unknown } | null)?.endpoint
    if (!isEndpoint(endpoint)) return answer(400)
    // Only the device itself knows its address, so knowing it is what proves the request is its own.
    const device = env.DEVICES.get(env.DEVICES.idFromName(endpoint))
    if (method === 'DELETE') {
      await device.forget()
      return answer(204)
    }
    const sent = await device.test()
    return answer(sent === 'sent' ? 204 : sent === 'gone' ? 404 : 502)
  },
} satisfies ExportedHandler<Env>
