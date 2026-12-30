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
/** Failures in a row before giving up on a device. A push service is never down for this many. */
const MOST_FAILURES = 100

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

/** Kept once known, because it never changes. Only the answer: a pending one belongs to the request that asked. */
let known: JsonWebKey | undefined
const keyPair = async (env: Env) => (known ??= await env.KEYS.get(env.KEYS.idFromName('keys')).pair())

/** The public half, as a browser wants it. */
function publicKey({ x, y }: JsonWebKey): string {
  const bytes = (part: string) => atob(part.replaceAll('-', '+').replaceAll('_', '/'))
  return btoa(`\x04${bytes(x!)}${bytes(y!)}`).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

type Sent = 'sent' | 'gone' | 'failed'

async function push(env: Env, subscription: Subscription, id: string): Promise<Sent> {
  try {
    const keys = await keyPair(env)
    const request = await buildPushPayload(
      { data: { id }, options: { ttl: LATEST / 1000, urgency: 'high' } },
      { ...subscription, expirationTime: null },
      { subject: 'https://dailyspellslots.com', publicKey: publicKey(keys), privateKey: keys.d! },
    )
    const response = await fetch(subscription.endpoint, { ...request, redirect: 'manual', signal: AbortSignal.timeout(10_000) })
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
  /** New each time the app changes something, to notice a change made while a push was on its way. */
  version: string
  /** When the app was last heard from. */
  seen: number
  due: { at: number; ids: string[] } | null
  /** Failures in a row. */
  failures: number
}

/** One device, and the timer for its next reminder. */
export class Device extends DurableObject<Env> {
  /** False if its address has stopped working, so the app gets a new one. */
  async keep(plan: Plan): Promise<boolean> {
    if (await this.ctx.storage.get('gone')) return false
    const now = Date.now()
    const before = await this.record()
    const record: Record = { ...plan, version: crypto.randomUUID(), seen: now, due: null, failures: 0 }
    // Ones that came due and haven't gone yet still go, if they weren't changed.
    const timeOf = (p: Plan | undefined, id: string) => p?.times.find((t) => t.id === id)?.time
    const waiting = before?.due && before.due.at <= now && now - before.due.at < LATEST
      ? before.due.ids.filter((id) => timeOf(plan, id) && timeOf(plan, id) === timeOf(before, id))
      : []
    if (before?.due && waiting.length > 0) {
      await this.ctx.storage.put<Record>('record', { ...record, due: { at: before.due.at, ids: waiting } })
      await this.ctx.storage.setAlarm(now)
    } else {
      await this.plan(record, now)
    }
    return true
  }

  async forget(): Promise<void> {
    await this.ctx.storage.deleteAlarm()
    await this.ctx.storage.deleteAll()
  }

  /** A second one asked for right after the first isn't sent, because the first is on its way. */
  async test(): Promise<Sent> {
    const record = await this.record()
    if (!record) return 'gone'
    const last = (await this.ctx.storage.get<number>('tested')) ?? 0
    if (Date.now() - last < TEST_EVERY) return 'sent'
    await this.ctx.storage.put('tested', Date.now())
    const sent = await push(this.env, record.subscription, 'test')
    if (sent === 'gone') await this.lose()
    if (sent === 'failed') await this.ctx.storage.delete('tested')
    return sent
  }

  async alarm(): Promise<void> {
    const record = await this.record()
    const now = Date.now()
    if (!record || now - record.seen >= KEPT) return this.forget()
    const { due } = record
    const failed: string[] = []
    let failures = record.failures
    if (due && now - due.at < LATEST) {
      for (const [i, id] of due.ids.entries()) {
        // Taken off the list first, so a change made meanwhile doesn't send it twice.
        await this.ctx.storage.put<Record>('record', { ...record, due: { at: due.at, ids: [...failed, ...due.ids.slice(i + 1)] } })
        const sent = await push(this.env, record.subscription, id)
        // The app can change or delete this while a push is on its way. Then what it said stands.
        if ((await this.record())?.version !== record.version) return
        if (sent === 'gone') return this.lose()
        if (sent === 'failed') failed.push(id)
      }
      failures = failed.length > 0 ? failures + 1 : 0
      if (failures >= MOST_FAILURES) return this.forget()
    }
    const next = { ...record, failures }
    if (due && failed.length > 0 && now + RETRY - due.at < LATEST) {
      await this.ctx.storage.put<Record>('record', { ...next, due: { at: due.at, ids: failed } })
      return this.ctx.storage.setAlarm(now + RETRY)
    }
    // From the one just sent, not from now, so one that came due during a retry still goes.
    await this.plan(next, Math.max(now - LATEST, due?.at ?? now))
  }

  private record = () => this.ctx.storage.get<Record>('record')

  /** Its address stopped working. Only that is kept, for as long as the app might still try to use it. */
  private async lose(): Promise<void> {
    await this.ctx.storage.deleteAll()
    await this.ctx.storage.put('gone', true)
    await this.ctx.storage.setAlarm(Date.now() + KEPT)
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
  // Only what says it is short is read at all.
  if (!(Number(request.headers.get('content-length')) <= 8000)) return null
  try {
    return JSON.parse(await request.text())
  } catch {
    return null
  }
}

/** Whether a browser's key is a real one. A made-up one would only fail at every reminder. */
const isRealKey = (p256dh: string) =>
  crypto.subtle
    .importKey('raw', Uint8Array.from(atob(p256dh.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0)), { name: 'ECDH', namedCurve: 'P-256' }, false, [])
    .then(() => true, () => false)

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const { method } = request
    const ask = `${method} ${url.pathname}`
    // Browsers name the page that is asking, so no other site can use a visitor's browser to call this.
    const origin = request.headers.get('origin')
    if (origin && origin !== url.origin) return answer(403)

    if (!['GET /api/reminders/key', 'PUT /api/reminders', 'DELETE /api/reminders', 'POST /api/reminders/test'].includes(ask)) return answer(404)

    const { success } = await env.LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? 'none' })
    if (!success) return answer(429)

    if (method === 'GET') return answer(200, { key: publicKey(await keyPair(env)) })
    const body = await read(request)
    if (method === 'PUT') {
      const plan = readPlan(body)
      if (!plan || !(await isRealKey(plan.subscription.keys.p256dh))) return answer(400)
      if (plan.key !== publicKey(await keyPair(env))) return answer(409)
      return answer((await env.DEVICES.get(env.DEVICES.idFromName(plan.subscription.endpoint)).keep(plan)) ? 204 : 410)
    }
    const endpoint = (body as { endpoint?: unknown } | null)?.endpoint
    if (!isEndpoint(endpoint)) return answer(400)
    // Only the device itself knows its address, so knowing it is what proves the request is its own.
    const device = env.DEVICES.get(env.DEVICES.idFromName(endpoint))
    if (method === 'DELETE') {
      await device.forget()
      return answer(204)
    }
    return answer({ sent: 204, gone: 404, failed: 502 }[await device.test()])
  },
} satisfies ExportedHandler<Env>
