import { DurableObject } from 'cloudflare:workers'
import { numbersPage, type Total } from './numbers'
import { SKIP_COOKIE, visitIn, type Visit } from './visits'

// The only code that runs on the server. It hands over the website's pages as they are and
// adds one to a total. Why it is built this way: docs/DECISIONS.md, "Counting visits".

const DAYS = 30
/** Made-up linking sites can't fill the table: after this many lines in a day, the rest share one. */
const LINES_A_DAY = 200

/** The totals: a day, a page, where people came from, and how many. Nothing about any one visit. */
export class Totals extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    ctx.storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS totals (day TEXT, page TEXT, source TEXT, n INTEGER, PRIMARY KEY (day, page, source)) WITHOUT ROWID',
    )
  }

  add(day: string, { page, source }: Visit): void {
    const sql = this.ctx.storage.sql
    const known = sql.exec('SELECT 1 FROM totals WHERE day = ? AND page = ? AND source = ?', day, page, source).toArray().length > 0
    const full = !known && Number(sql.exec('SELECT count(*) AS c FROM totals WHERE day = ?', day).one().c) >= LINES_A_DAY
    sql.exec(
      'INSERT INTO totals VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1',
      day, page, full ? 'other sites' : source,
    )
  }

  since(day: string): Total[] {
    return this.ctx.storage.sql.exec('SELECT day, page, source, n FROM totals WHERE day >= ?', day).toArray() as unknown as Total[]
  }
}

const totals = (env: Env) => env.TOTALS.get(env.TOTALS.idFromName('website'))
const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10)

/** Compares hashes, so how long it takes says nothing about the password. */
async function matches(given: string, wanted: string): Promise<boolean> {
  const [a, b] = await Promise.all(
    [given, wanted].map(async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))),
  )
  return a.reduce((difference, byte, i) => difference | (byte ^ b[i]), 0) === 0
}

function passwordIn(request: Request): string {
  try {
    const [kind, value] = (request.headers.get('authorization') ?? '').split(' ')
    // The browser asks for a name too. Any name will do.
    return kind === 'Basic' ? atob(value).replace(/^[^:]*:/, '') : ''
  } catch {
    return ''
  }
}

async function numbers(request: Request, env: Env): Promise<Response> {
  const safe = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'strict-transport-security': 'max-age=31536000' }
  if (!env.NUMBERS_PASSWORD) return new Response('Not set up', { status: 404, headers: safe })
  if (!(await matches(passwordIn(request), env.NUMBERS_PASSWORD)))
    return new Response('Password needed', { status: 401, headers: { ...safe, 'www-authenticate': 'Basic realm="Website numbers"' } })

  const days = Array.from({ length: DAYS }, (_, i) => dayOf(Date.now() - i * 86_400_000))
  const nonce = crypto.randomUUID()
  return new Response(numbersPage(await totals(env).since(days[DAYS - 1]), days, nonce), {
    headers: {
      ...safe,
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': `default-src 'none'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
      'set-cookie': `${SKIP_COOKIE}; Path=/; Max-Age=34560000; HttpOnly; Secure; SameSite=Lax`,
    },
  })
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (new URL(request.url).pathname === '/numbers') return numbers(request, env)
    const response = await env.ASSETS.fetch(request)
    const visit = response.ok || response.status === 304 ? visitIn(request) : null
    // After the page is on its way, and a failure here never reaches the visitor.
    if (visit) ctx.waitUntil(totals(env).add(dayOf(Date.now()), visit).catch(() => {}))
    return response
  },
}
