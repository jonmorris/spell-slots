/** What is counted when a page of the website is opened. */
export interface Visit {
  page: string
  /** The site whose link was followed, `direct` when there is none, or `inside` for a link on our own pages. */
  source: string
}

export const DIRECT = 'direct'
export const INSIDE = 'inside'
/** The first time the app opens from the website. After that it comes from the device, so it isn't seen here. */
export const APP = '/app/'

/** Has to match `run_worker_first` in wrangler.jsonc. */
export const PAGES = ['/', '/features', '/spell-slots', '/habit-tracker-without-streaks', '/privacy', APP]

/** Set on the owner's own devices by the numbers page, so their visits don't count. Nobody else gets it. */
export const SKIP_COOKIE = 'not-counted=1'

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|monitor|curl|wget|python|http/i

/** Reads only the web address of the linking site, never the page there or anything searched for. */
function siteOf(referer: string | null, own: string): string {
  try {
    const { protocol, hostname } = new URL(referer ?? '')
    const site = hostname.replace(/^www\./, '')
    if (!/^https?:$/.test(protocol) || !/^[a-z0-9.-]{3,80}$/.test(site) || !site.includes('.')) return DIRECT
    return site === own ? DIRECT : site
  } catch {
    return DIRECT
  }
}

/**
 * The visit in a request, or null when there is nothing to count. It uses only what every
 * browser sends with a page request, and never the visitor's address.
 */
export function visitIn(request: Request): Visit | null {
  const { headers } = request
  const { pathname, hostname } = new URL(request.url)
  if (request.method !== 'GET' || !PAGES.includes(pathname)) return null
  // Browsers say when someone is opening a page. Most robots don't.
  if (headers.get('sec-fetch-mode') !== 'navigate' || headers.get('sec-fetch-dest') !== 'document') return null
  if (headers.has('sec-purpose') || BOT.test(headers.get('user-agent') ?? 'bot')) return null
  if ((headers.get('cookie') ?? '').split('; ').includes(SKIP_COOKIE)) return null

  // Our pages don't say where a link came from, but the browser still says it was one of ours.
  const inside = headers.get('sec-fetch-site') === 'same-origin'
  if (pathname === APP && !inside) return null
  return { page: pathname, source: inside ? INSIDE : siteOf(headers.get('referer'), hostname) }
}
