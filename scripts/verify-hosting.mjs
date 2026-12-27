// Checks the site as Cloudflare will serve it: from the root of its own address, with the
// headers in public/_headers. Builds first, because wrangler.jsonc says to.
// Run: npm run verify:hosting
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const PORT = 4187
const ORIGIN = `http://localhost:${PORT}/`
const APP = `${ORIGIN}app/`
const CHROMIUM = [
  process.env.CHROMIUM_PATH,
  '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
].find((p) => p && existsSync(p))

// Visit totals start empty each time.
const STORE = mkdtempSync(join(tmpdir(), 'spell-slots-'))

const results = []
const check = (name, ok) => results.push([name, Boolean(ok)])

// Its own process group, because wrangler starts others that have to stop with it.
const server = spawn('node_modules/.bin/wrangler', ['dev', '--port', String(PORT), '--persist-to', STORE, '--var', 'NUMBERS_PASSWORD:made-up'], {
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
  const context = await browser.newContext()
  const app = await context.newPage()
  const problems = []
  app.on('pageerror', (e) => problems.push(e.message))
  app.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  await app.goto(ORIGIN, { waitUntil: 'networkidle' })
  check('the website keeps nothing on the device', await app.evaluate(async () => !localStorage.length && !(await navigator.serviceWorker.getRegistrations()).length))
  await app.getByRole('link', { name: 'Open the app' }).first().click()
  await app.waitForFunction(() => navigator.serviceWorker.controller)
  check('nothing says preview', !/preview/i.test(await app.locator('body').innerText()))
  check('the app opens', await app.getByRole('button', { name: 'Get started' }).isVisible())
  check('with nothing blocked or broken', problems.length === 0)
  await context.setOffline(true)
  await app.reload()
  check('and opens again offline', await app.getByRole('button', { name: 'Get started' }).isVisible())
  await context.setOffline(false)

  /* ---------- counting visits, worker/ ---------- */
  const numbers = (password) => fetch(`${ORIGIN}numbers`, password ? { headers: { authorization: `Basic ${btoa(`owner:${password}`)}` } } : {})
  const totals = async () => {
    const text = (await (await numbers('made-up')).text()).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    return ['Visits', 'Pages opened', 'Went on to the app for the first time'].map((name) => Number(text.match(new RegExp(`${name} (\\d+)`))?.[1])).join()
  }
  check('the numbers need the password', (await numbers()).status === 401 && (await numbers('wrong')).status === 401)
  // Everything above came from a script or a browser that says it is headless.
  check('robots and tests aren’t counted', (await totals()) === '0,0,0')
  // Named without "Headless", so it counts as a person would.
  const person = await browser.newContext({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36' })
  const visitor = await person.newPage()
  await visitor.goto(ORIGIN, { referer: 'https://www.example.com/search?q=private' })
  await visitor.getByRole('link', { name: 'Features' }).first().click()
  await visitor.waitForURL(`${ORIGIN}features`)
  await visitor.getByRole('link', { name: 'Open the app' }).first().click()
  await visitor.waitForFunction(() => navigator.serviceWorker.controller)
  await visitor.waitForTimeout(500)
  check('a visit, its pages and the step to the app are counted once each', (await totals()) === '1,2,1')
  const shown = await (await numbers('made-up')).text()
  check('with the site it came from, and nothing else about the link', shown.includes('>example.com<') && !/private|search/.test(shown))
  await visitor.reload()
  await visitor.goto(APP)
  check('using the app isn’t counted', (await totals()) === '1,2,1')
  check('a visitor gets no cookies', (await person.cookies()).length === 0)
  const owner = await numbers('made-up')
  check('the numbers aren’t kept, listed or framed', owner.headers.get('cache-control') === 'no-store' && owner.headers.get('x-robots-tag') === 'noindex' && /frame-ancestors 'none'/.test(owner.headers.get('content-security-policy')))
  await visitor.setExtraHTTPHeaders({ cookie: owner.headers.get('set-cookie').split(';')[0] })
  await visitor.goto(`${ORIGIN}spell-slots`)
  check('a device that has opened the numbers isn’t counted', (await totals()) === '1,2,1')
  await person.close()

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
  rmSync(STORE, { recursive: true, force: true })
}

for (const [name, ok] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`)
const failed = results.filter(([, ok]) => !ok).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
