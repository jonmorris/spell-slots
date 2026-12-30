import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readPlan, type Plan } from './request'

vi.mock('cloudflare:workers', () => ({
  DurableObject: class {
    constructor(public ctx: unknown, public env: unknown) {}
  },
}))
const { Device, Keys } = await import('./index')

const b64 = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(bytes as Uint8Array).toString('base64url')

/** A browser's side: the keys it makes when it subscribes, and how it opens what arrives. */
async function browser() {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
  const mine = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey))
  const auth = crypto.getRandomValues(new Uint8Array(16))
  const derive = async (secret: Uint8Array, salt: Uint8Array, info: Uint8Array, length: number) =>
    new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: salt as BufferSource, info: info as BufferSource },
      await crypto.subtle.importKey('raw', secret as BufferSource, 'HKDF', false, ['deriveBits']), length * 8))
  const text = (s: string) => new TextEncoder().encode(s)
  return {
    subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: b64(mine), auth: b64(auth) } },
    /** RFC 8291, written out here so the library is checked against something other than itself. */
    async open(body: ArrayBuffer) {
      const all = new Uint8Array(body)
      const salt = all.slice(0, 16)
      const theirs = all.slice(21, 21 + all[20])
      const shared = new Uint8Array(await crypto.subtle.deriveBits(
        { name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, pair.privateKey, 256))
      const secret = await derive(shared, auth, new Uint8Array([...text('WebPush: info\0'), ...mine, ...theirs]), 32)
      const key = await derive(secret, salt, text('Content-Encoding: aes128gcm\0'), 16)
      const iv = await derive(secret, salt, text('Content-Encoding: nonce\0'), 12)
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt']), all.slice(21 + all[20]))
      const decoded = new TextDecoder().decode(plain)
      return JSON.parse(decoded.slice(0, decoded.lastIndexOf('\x02')))
    },
  }
}

function storage() {
  const kept = new Map<string, unknown>()
  let alarm: number | null = null
  return {
    kept,
    get alarm() { return alarm },
    get: async (k: string) => structuredClone(kept.get(k)),
    put: async (k: string, v: unknown) => void kept.set(k, structuredClone(v)),
    delete: async (k: string) => kept.delete(k),
    deleteAll: async () => kept.clear(),
    setAlarm: async (at: number) => { alarm = at },
    deleteAlarm: async () => { alarm = null },
  }
}

const utc = (text: string) => Date.parse(`${text}:00Z`)
const DAY = 864e5

describe('a device the server sends to', () => {
  let store: ReturnType<typeof storage>
  let device: InstanceType<typeof Device>
  let person: Awaited<ReturnType<typeof browser>>
  let sent: { url: string; init: RequestInit }[]
  let status: number
  const plan = (): Plan => ({ subscription: person.subscription, key: 'k', zone: 'UTC', times: [
    { id: 'morning', time: '08:00', days: [0, 1, 2, 3, 4, 5, 6], skip: [] },
    { id: 'evening', time: '20:00', days: [0, 1, 2, 3, 4, 5, 6], skip: [] },
  ] })
  /** Lets the timer go off, a moment late by default. */
  const ring = async (late = 1000) => {
    vi.setSystemTime(store.alarm! + late)
    await device.alarm()
  }

  beforeEach(async () => {
    vi.useFakeTimers({ now: utc('2027-01-10T07:00'), toFake: ['Date'] })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    person = await browser()
    sent = []
    status = 201
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      sent.push({ url, init })
      return new Response(null, { status })
    })
    const keys = new Keys({ storage: storage(), blockConcurrencyWhile: (f: () => unknown) => f() } as never, {} as never)
    store = storage()
    device = new Device({ storage: store } as never, { KEYS: { idFromName: () => 'k', get: () => keys } } as never)
    await device.keep(plan())
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('gets each reminder at its time, and only its id', async () => {
    expect(store.alarm).toBe(utc('2027-01-10T08:00'))
    await ring()
    expect(store.alarm).toBe(utc('2027-01-10T20:00'))
    await ring()
    expect(store.alarm).toBe(utc('2027-01-11T08:00'))
    expect(await Promise.all(sent.map((s) => person.open(s.init.body as ArrayBuffer)))).toEqual([{ id: 'morning' }, { id: 'evening' }])
    const headers = new Headers(sent[0].init.headers)
    expect([headers.get('ttl'), headers.get('urgency')]).toEqual(['3600', 'high'])
  })

  it('is tried again when a push service is down, but never an hour late', async () => {
    status = 503
    await ring()
    expect(store.alarm).toBe(utc('2027-01-10T08:05') + 1000)
    status = 201
    await ring()
    expect([sent.length, store.alarm]).toEqual([2, utc('2027-01-10T20:00')])
    status = 503
    for (let i = 0; i < 20 && store.alarm! < utc('2027-01-11T08:00'); i++) await ring()
    expect(store.alarm).toBe(utc('2027-01-11T08:00'))
    expect(sent.length).toBeLessThan(16)
    await ring(2 * 3600_000)
    expect(store.alarm).toBe(utc('2027-01-11T20:00'))
  })

  it('is forgotten once its address stops working', async () => {
    status = 410
    await ring()
    expect([...store.kept.keys()]).toEqual(['gone'])
    // So the app is told to get a new one.
    expect(await device.keep(plan())).toBe(false)
    await ring()
    expect([store.kept.size, store.alarm]).toEqual([0, null])
  })

  it('keeps a change or a deletion made while a push is on its way', async () => {
    const meanwhile = (act: () => Promise<unknown>) => vi.stubGlobal('fetch', async () => {
      await act()
      return new Response(null, { status: 201 })
    })
    meanwhile(() => device.keep({ ...plan(), times: [{ id: 'noon', time: '12:00', days: [0], skip: [] }] }))
    await ring()
    expect(store.alarm).toBe(utc('2027-01-10T12:00'))
    meanwhile(() => device.forget())
    await ring()
    expect([store.kept.size, store.alarm]).toEqual([0, null])
  })

  it('still sends one that was waiting when the app changed something', async () => {
    const two = { ...plan(), times: ['a', 'b'].map((id) => ({ id, time: '08:00', days: [0, 1, 2, 3, 4, 5, 6], skip: [] })) }
    await device.keep(two)
    let pushes = 0
    vi.stubGlobal('fetch', async () => {
      if (++pushes === 1) await device.keep(two)
      return new Response(null, { status: 201 })
    })
    await ring()
    expect((store.kept.get('record') as { due: { ids: string[] } }).due.ids).toEqual(['b'])
    await ring()
    expect(pushes).toBe(2)
    expect((store.kept.get('record') as { due: { ids: string[] } }).due.ids).toEqual(['a', 'b'])
  })

  it('is given up on after failing for days', async () => {
    status = 403
    for (let i = 0; i < 200 && store.kept.size > 0; i++) await ring()
    expect([store.kept.size, sent.length]).toEqual([0, 100])
  })

  it('is forgotten when the app hasn’t been opened for a while', async () => {
    for (let i = 0; i < 60 && store.kept.size > 0; i++) await ring(0)
    expect(store.kept.size).toBe(0)
    expect(Date.now() - utc('2027-01-10T07:00')).toBe(17 * DAY)
  })

  it('leaves nothing behind when asked to forget', async () => {
    await device.forget()
    expect([store.kept.size, store.alarm]).toEqual([0, null])
    expect(await device.test()).toBe('gone')
  })
})

describe('what the server accepts', () => {
  const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }
  const good = { subscription: { endpoint: 'https://web.push.apple.com/abc', keys }, key: 'k', zone: 'Europe/London', times: [{ id: 'a', time: '08:00', days: [1], skip: [] }] }
  const withEndpoint = (endpoint: string) => ({ ...good, subscription: { endpoint, keys } })

  it('is a whole plan, with anything extra left out', () => {
    expect(readPlan({ ...good, times: [{ ...good.times[0], text: 'secret' }], name: 'x' })).toEqual(good)
  })

  it('is never an address that isn’t a browser’s push service', () => {
    for (const endpoint of ['https://example.com/a', 'http://fcm.googleapis.com/a', 'https://fcm.googleapis.com.evil.com/a', 'https://evilpush.apple.com/a', 'https://a@fcm.googleapis.com/a', 'https://fcm.googleapis.com:8080/a', 'nonsense'])
      expect(readPlan(withEndpoint(endpoint)), endpoint).toBeNull()
  })

  it('is never something it can’t use', () => {
    const time = good.times[0]
    for (const bad of [null, 'x', {}, { ...good, zone: 'Nowhere/Here' }, { ...good, times: [] }, { ...good, times: Array(11).fill(time) },
      ...[{ time: '24:00' }, { days: [7] }, { days: [] }, { skip: ['soon'] }, { id: '' }].map((part) => ({ ...good, times: [{ ...time, ...part }] }))])
      expect(readPlan(bad)).toBeNull()
  })
})
