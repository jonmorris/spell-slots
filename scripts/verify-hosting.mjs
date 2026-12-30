// Checks the site as Cloudflare will serve it: from the root of its own address, with the
// headers in public/_headers. Builds first, because wrangler.jsonc says to.
// Run: npm run verify:hosting
import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { chromium } from 'playwright'

const PORT = 4187
const ORIGIN = `http://localhost:${PORT}/`
const APP = `${ORIGIN}app/`
const CHROMIUM = [
  process.env.CHROMIUM_PATH,
  '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
].find((p) => p && existsSync(p))

const results = []
const check = (name, ok) => results.push([name, Boolean(ok)])

// Its own process group, because wrangler starts others that have to stop with it.
const server = spawn('node_modules/.bin/wrangler', ['dev', '--port', String(PORT)], {
  stdio: 'ignore',
  detached: true,
  env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
})

async function waitForServer(attempts = 120) {
  for (let i = 0; i < attempts; i++) {
    try {
      if ((await fetch(ORIGIN)).ok) return
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('wrangler dev never came up')
}

let browser
let other

/** Runs in the page. The test browser has no push service, so this makes up what one gives out. */
function pushService() {
  const text = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
  let made = null
  PushManager.prototype.getSubscription = async () => made
  PushManager.prototype.subscribe = async ({ applicationServerKey }) => {
    const key = Uint8Array.from(atob(applicationServerKey.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0)).buffer
    const { publicKey } = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
    const keys = { p256dh: text(await crypto.subtle.exportKey('raw', publicKey)), auth: text(crypto.getRandomValues(new Uint8Array(16))) }
    const endpoint = 'https://fcm.googleapis.com/fcm/send/made-up'
    made = { endpoint, options: { applicationServerKey: key }, toJSON: () => ({ endpoint, keys }), unsubscribe: async () => { made = null; return true } }
    return made
  }
}

/** A reminder from turning it on to erasing everything, against the real server code. */
async function reminders() {
  // The smaller test browser never allows notifications.
  const full = await chromium.launch({ executablePath: CHROMIUM, channel: CHROMIUM ? undefined : 'chromium' })
  try {
    const context = await full.newContext({ permissions: ['notifications'] })
    await context.addInitScript(pushService)
    const page = await context.newPage()
    page.setDefaultTimeout(8000)
    const asked = []
    context.on('response', (r) => { if (r.url().includes('/api/')) asked.push({ method: r.request().method(), status: r.status(), body: r.request().postData() ?? '' }) })
    const told = async (method) => {
      for (let i = 0; i < 40 && !asked.some((a) => a.method === method); i++) await page.waitForTimeout(100)
      return asked.findLast((a) => a.method === method)
    }
    const button = (name) => page.getByRole('button', { name })
    await page.goto(APP)
    await page.waitForFunction(() => navigator.serviceWorker.controller)
    await page.evaluate(() => {
      const save = JSON.parse(localStorage.getItem('spell-slots/v2'))
      localStorage.setItem('spell-slots/v2', JSON.stringify({ ...save, onboarded: true }))
    })
    await page.reload()
    await page.getByRole('navigation').getByRole('button', { name: 'Character' }).click()
    await button('Settings').click()
    check('the server hears nothing before a reminder is on', asked.length === 0)
    await button('Add a reminder').click()
    await page.getByLabel('What it says').fill('Call the clinic')
    await button('Set reminder').click()
    const plan = await told('PUT')
    const sent = JSON.parse(plan?.body ?? '{}')
    check('a reminder tells it the times', plan?.status === 204 && sent.times?.[0]?.time === '12:00' && Object.keys(sent).join() === 'subscription,key,zone,times')
    check('and never what it says', !asked.some((a) => a.body.includes('clinic')))

    const cdp = await context.newCDPSession(page)
    const found = new Promise((resolve) => cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => e.registrations[0] && resolve(e.registrations[0].registrationId)))
    await cdp.send('ServiceWorker.enable')
    await cdp.send('ServiceWorker.deliverPushMessage', { origin: ORIGIN.slice(0, -1), registrationId: await found, data: JSON.stringify({ id: sent.times?.[0]?.id }) })
    // Not waitForFunction, which takes the promise of an async function as a yes.
    const arrived = () => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications())[0]?.title)
    let shown = await arrived()
    for (let i = 0; i < 40 && !shown; i++) {
      await page.waitForTimeout(100)
      shown = await arrived()
    }
    check('one that arrives says it', shown === 'Call the clinic')

    await button('Start over').click()
    await button('Erase everything').click()
    check('erasing has the server forget the device', (await told('DELETE'))?.status === 204)
    check('and leaves none of it here', !(await page.evaluate(() => caches.has('spell-slots-reminders'))))
  } finally {
    await full.close()
  }
}
try {
  await waitForServer()
  const page = await fetch(ORIGIN)
  const header = (name) => page.headers.get(name) ?? ''
  check('other sites can’t frame it', header('content-security-policy') === "frame-ancestors 'none'" && header('x-frame-options') === 'DENY')
  check('file types aren’t guessed', header('x-content-type-options') === 'nosniff')
  check('links don’t say where they came from', header('referrer-policy') === 'no-referrer')
  check('it can’t ask for the camera, microphone or location', /camera=\(\), microphone=\(\), geolocation=\(\)/.test(header('permissions-policy')))
  check('browsers keep to https', /max-age=\d{8}/.test(header('strict-transport-security')))
  check('the page is checked for a new version', /must-revalidate/.test(header('cache-control')))
  check('so is the service worker', /must-revalidate/.test((await fetch(`${ORIGIN}sw.js`)).headers.get('cache-control')))
  check('Cloudflare can’t add its own scripts to the page', /no-transform/.test(header('cache-control')))
  const html = await page.text()
  const appPage = await fetch(APP)
  const appHtml = await appPage.text()
  check('the app has the same headers', appPage.ok && ['content-security-policy', 'x-frame-options', 'cache-control'].every((h) => appPage.headers.get(h) === header(h)))
  check('and an address without its last slash still finds it', (await fetch(`${ORIGIN}app`)).url === APP)
  const script = appHtml.match(/src="\/(assets\/[^"]+\.js)"/)?.[1]
  check('files with a version in their name are kept', (await fetch(ORIGIN + script)).headers.get('cache-control') === 'public, max-age=31536000, immutable')
  const privacy = await fetch(`${ORIGIN}privacy`)
  check('the privacy page has an address of its own, with nothing added by Cloudflare',
    privacy.ok && (await privacy.text()).includes('<h1>Privacy</h1>') && /no-transform/.test(privacy.headers.get('cache-control')))
  const missing = await fetch(`${ORIGIN}no/such/page`)
  check('a wrong address says so', missing.status === 404 && (await missing.text()).includes('There’s no page here'))
  const picture = await fetch(`${ORIGIN}link-picture.png`)
  check('the picture for shared links is there', picture.ok && picture.headers.get('content-type') === 'image/png')
  check('search engines may list it', !/noindex/.test(html) && html.includes('<link rel="canonical" href="https://dailyspellslots.com/">'))
  check('search results lead to the website, not into the app', /noindex/.test(appHtml))
  const sitemap = await (await fetch(`${ORIGIN}sitemap.xml`)).text()
  const listed = [...sitemap.matchAll(/<loc>https:\/\/dailyspellslots\.com\/(.*?)<\/loc>/g)].map((m) => m[1])
  const found = await Promise.all(listed.map(async (path) => {
    const r = await fetch(ORIGIN + path, { redirect: 'manual' })
    return r.ok && (await r.text()).includes(`<link rel="canonical" href="https://dailyspellslots.com/${path}">`)
  }))
  check('every page in the sitemap is there, at that address', listed.length === 5 && found.every(Boolean))
  check('the headers file isn’t published', (await fetch(`${ORIGIN}_headers`)).status === 404)
  const manifest = await (await fetch(`${ORIGIN}manifest.webmanifest`)).json()
  check('it installs as the app, with the identity it has always had', manifest.id === '/' && manifest.start_url === '/app/' && manifest.scope === '/')

  browser = await chromium.launch({ executablePath: CHROMIUM })
  // The public pages should still explain the app and link to it without the demo script.
  const plain = await browser.newPage({ javaScriptEnabled: false })
  const titles = new Set()
  const descriptions = new Set()
  for (const path of ['', 'features', 'spell-slots', 'habit-tracker-without-streaks']) {
    await plain.goto(ORIGIN + path)
    const title = await plain.title()
    const description = await plain.locator('meta[name="description"]').getAttribute('content')
    check(`/${path} has its own title and description`, title.trim() && description?.trim() && !titles.has(title) && !descriptions.has(description))
    titles.add(title)
    descriptions.add(description)
    check(`/${path} has one main heading and an app link without JavaScript`,
      (await plain.getByRole('heading', { level: 1 }).count()) === 1 && await plain.locator('main a[href="/app/"]').first().isVisible())
  }
  await plain.close()

  const context = await browser.newContext()
  const app = await context.newPage()
  const problems = []
  app.on('pageerror', (e) => problems.push(e.message))
  app.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  await app.goto(ORIGIN, { waitUntil: 'networkidle' })
  check('the website keeps nothing on the device', await app.evaluate(async () => !localStorage.length && !(await navigator.serviceWorker.getRegistrations()).length))
  await app.getByRole('button', { name: 'Read 10 pages' }).click()
  await app.getByRole('button', { name: 'Cast spell' }).click()
  check('finishing the sample day stores no progress', await app.evaluate(() => !localStorage.length && !sessionStorage.length))
  await app.getByRole('link', { name: 'Open the app' }).first().click()
  check('the sample task stays out of the app link', app.url() === APP)
  await app.waitForFunction(() => navigator.serviceWorker.controller)
  check('nothing says preview', !/preview/i.test(await app.locator('body').innerText()))
  check('the app opens', await app.getByRole('button', { name: 'Get started' }).isVisible())
  check('with nothing blocked or broken', problems.length === 0)
  await context.setOffline(true)
  await app.reload()
  check('and opens again offline', await app.getByRole('button', { name: 'Get started' }).isVisible())
  await context.setOffline(false)

  /* ---------- the privacy page, and no debug buttons ---------- */
  await app.getByRole('link', { name: 'Privacy' }).click()
  check('the privacy page opens from the first screen', await app.getByRole('heading', { name: 'Privacy' }).isVisible())
  await app.getByRole('link', { name: 'Open the app' }).click()
  await app.getByRole('button', { name: 'Get started' }).waitFor()
  // Someone who was testing when the debug buttons went away.
  await app.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('spell-slots/v2'))
    localStorage.setItem('spell-slots/before-debug', JSON.stringify({ ...save, onboarded: true, xp: 7 }))
    localStorage.setItem('spell-slots/v2', JSON.stringify({ ...save, onboarded: true, debugDays: 3 }))
  })
  await app.reload()
  await app.getByRole('navigation').getByRole('button', { name: 'Character' }).click()
  await app.getByRole('button', { name: 'Settings' }).click()
  check('the debug buttons are gone', (await app.getByRole('heading', { name: 'Debug' }).count()) === 0 && (await app.getByRole('button', { name: 'Next day' }).count()) === 0)
  // While src/contact.ts is empty there is nowhere to send a report, so none is offered.
  const contact = readFileSync('src/contact.ts', 'utf8').match(/CONTACT: string = '(.*)'/)[1]
  const offered = await app.getByRole('button', { name: 'Report a problem' }).count()
  const privacyText = await (await fetch(`${ORIGIN}privacy`)).text()
  check('reporting a problem is offered only with an address to write to',
    contact ? offered === 1 && privacyText.includes(`mailto:${contact}`) : offered === 0 && !/mailto:|contact -->/.test(privacyText))
  await app.getByRole('button', { name: 'Put my save back' }).click()
  await app.getByRole('button', { name: 'Put my save back' }).waitFor({ state: 'detached' })
  await app.waitForTimeout(300)
  const back = await app.evaluate(() => JSON.parse(localStorage.getItem('spell-slots/v2')))
  check('a save set aside by them can still be put back', back.xp === 7 && !back.debugDays)

  await reminders()

  // Another site, trying to show the app inside its own page.
  other = createServer((_, res) => res.setHeader('content-type', 'text/html').end(`<iframe src="${APP}"></iframe>`))
  await new Promise((r) => other.listen(PORT + 1, r))
  const outside = await (await browser.newContext()).newPage()
  await outside.goto(`http://127.0.0.1:${PORT + 1}/`, { waitUntil: 'networkidle' })
  check('a page elsewhere gets nothing in its frame', (await outside.frameLocator('iframe').getByRole('button', { name: 'Get started' }).count()) === 0)
  if (problems.length) console.log(problems.join('\n'))
} finally {
  await browser?.close()
  other?.close()
  try {
    process.kill(-server.pid)
  } catch {
    // already stopped
  }
}

for (const [name, ok] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`)
const failed = results.filter(([, ok]) => !ok).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
