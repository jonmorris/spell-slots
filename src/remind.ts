/**
 * Keeps this device's reminders in step with what the player set: the permission, the address
 * the browser gives out for notifications, what the server is told, and the words kept here for
 * the service worker (public/reminders-sw.js). What they say and when is in game/reminders.ts.
 */

import { linesOf, timesOf, type Lines } from './game/reminders'
import { RENEW_DAYS } from './game/sendTimes'
import type { GameState } from './game/types'

const STORE = 'spell-slots-reminders'
/** An address nothing is served at, that the service worker can work out too. */
const KEPT = `${import.meta.env.BASE_URL}kept-reminders`
const API = '/api/reminders'
const DAY = 24 * 60 * 60 * 1000
/** Tells the server the app is still in use, well before it would stop. Not on every visit, so it doesn't learn when those are. */
const RENEW_AFTER = RENEW_DAYS * DAY

interface Kept {
  lines: Lines
  /** What the server was last told, and when. */
  told?: { plan: string; at: number }
}

/** `install` is an iPhone or iPad where the app is open in a browser: only a Home Screen app may send there. */
export type CanRemind = 'yes' | 'install' | 'preview' | 'no'

export function canRemind(): CanRemind {
  // GitHub Pages only serves files, so nothing there could send one.
  if (location.hostname.endsWith('.github.io')) return 'preview'
  if ('standalone' in navigator && !navigator.standalone) return 'install'
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window ? 'yes' : 'no'
}

export const isAllowed = () => canRemind() === 'yes' && Notification.permission === 'granted'

/* ---------------------------------------------------------------- kept on this device */

async function readKept(): Promise<Kept | null> {
  if (!('caches' in window) || !(await caches.has(STORE))) return null
  const response = await (await caches.open(STORE)).match(KEPT)
  return response ? response.json() : null
}

const writeKept = async (kept: Kept) => (await caches.open(STORE)).put(KEPT, new Response(JSON.stringify(kept)))

/* ---------------------------------------------------------------- the browser and the server */

async function worker(): Promise<ServiceWorkerRegistration> {
  const waited = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('No service worker')), 8000))
  return Promise.race([navigator.serviceWorker.ready, waited])
}

async function ask(method: string, path = '', body?: string): Promise<Response> {
  const response = await fetch(API + path, { method, body, headers: body ? { 'content-type': 'application/json' } : undefined, signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
  return response
}

/** The address notifications for this device go to. The browser makes one the first time. */
async function subscribe(): Promise<PushSubscription> {
  const { pushManager } = await worker()
  const already = await pushManager.getSubscription()
  if (already) return already
  const { key } = await (await ask('GET', '/key')).json()
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
}

/** Forgets everything. Taking the address back means nothing can arrive, even if the server can't be told. */
async function stop(): Promise<void> {
  await caches.delete(STORE)
  const subscription = await (await worker()).pushManager.getSubscription()
  if (!subscription) return
  const { endpoint } = subscription
  await subscription.unsubscribe()
  await ask('DELETE', '', JSON.stringify({ endpoint })).catch(() => {})
}

async function update(state: GameState): Promise<void> {
  const kept = await readKept()
  const times = timesOf(state)
  if (times.length === 0 || !isAllowed()) {
    if (kept) await stop()
    return
  }
  const lines = linesOf(state)
  await writeKept({ ...kept, lines })
  const subscription = await subscribe()
  const plan = JSON.stringify({ subscription, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, times })
  if (kept?.told?.plan === plan && Date.now() - kept.told.at < RENEW_AFTER) return
  await ask('PUT', '', plan)
  await writeKept({ lines, told: { plan, at: Date.now() } })
}

/* ---------------------------------------------------------------- what the app calls */

let inStep = true
const listeners = new Set<() => void>()
export const isInStep = () => inStep
export function onStep(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

let queue: Promise<unknown> = Promise.resolve()

/** Brings everything up to date with what the player set. One at a time, so an older change never lands last. */
export function keepInStep(state: GameState): Promise<boolean> {
  const turn = queue.then(async () => {
    if (canRemind() !== 'yes') return true
    try {
      await update(state)
      inStep = true
    } catch {
      inStep = false
    }
    for (const listener of listeners) listener()
    return inStep
  })
  queue = turn
  return turn
}

export type Turned = 'on' | 'blocked' | 'unanswered' | 'failed'

/** Asks for permission, which a browser only allows right after a tap, and makes sure the server is there. */
export async function turnOn(): Promise<Turned> {
  const answer = await Notification.requestPermission()
  if (answer !== 'granted') return answer === 'denied' ? 'blocked' : 'unanswered'
  try {
    await subscribe()
    return 'on'
  } catch {
    return 'failed'
  }
}

/**
 * Has the server send one now. An address can stop working without the browser saying so. The
 * server then forgets it, so this starts over with a new one and tries once more.
 */
export async function sendTest(state: GameState): Promise<boolean> {
  const send = async () => {
    const { endpoint } = await subscribe()
    await ask('POST', '/test', JSON.stringify({ endpoint }))
    return true
  }
  try {
    return await send()
  } catch {
    try {
      await stop()
      return (await keepInStep(state)) && (await send())
    } catch {
      return false
    }
  }
}
