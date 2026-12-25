// End-to-end checks that unit tests cannot cover: that the built app installs as
// a PWA, runs with the network switched off, and rolls the day over on its own.
// Run: npm run build && npm run verify
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

const PORT = 4179
// Honour BASE_PATH so a subpath deploy (GitHub Pages serves a project site from
// /<repo>/) can be verified exactly as it will be served.
const BASE = process.env.BASE_PATH ?? '/'
const ORIGIN = `http://localhost:${PORT}${BASE}`
const CHROMIUM = [
  process.env.CHROMIUM_PATH,
  '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
].find((p) => p && existsSync(p))

const results = []
const check = (name, ok) => results.push([name, Boolean(ok)])

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT)], {
  stdio: 'ignore',
  detached: false,
})

async function waitForServer(attempts = 40) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(ORIGIN)
      if (res.ok) return
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('preview server never came up')
}

const dayKeyIn = (page) =>
  page.evaluate(() => {
    const d = new Date()
    const p = (n) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
  })

const read = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('spell-slots/v2')))

/** Walks the first session: one priority, one cantrip, default planning time. */
async function setUp(page) {
  await page.getByLabel('Type one thing').fill('Read five pages')
  await page.getByRole('button', { name: 'Add' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Make the bed' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Start' }).click()
}

let browser
try {
  await waitForServer()
  browser = await chromium.launch({ executablePath: CHROMIUM })

  /* ---------- the date moves on by itself ---------- */
  {
    const context = await browser.newContext({ viewport: { width: 400, height: 860 } })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(ORIGIN, { waitUntil: 'networkidle' })
    await setUp(page)
    check('a new player starts with one prepared spell', (await page.locator('.day-line').textContent()) === '0 of 1 spell cast')

    await page.getByRole('button', { name: /^Read five pages/ }).click()
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: 'Prepare tomorrow' }).click()
    await page.getByLabel('Add something new').fill('Call the dentist')
    await page.getByRole('dialog').getByRole('button', { name: 'Add' }).click()
    await page.getByRole('button', { name: 'Done' }).click()
    await page.waitForTimeout(300)

    const before = await read(page)
    check('the first cast earns 10 XP and level 2', before.xp === 10 && before.level === 2)

    // A day later.
    await page.clock.install({ time: Date.now() + 24 * 60 * 60 * 1000 })
    await page.reload({ waitUntil: 'networkidle' })
    await page.waitForTimeout(500)
    const after = await read(page)
    check('the new day is today', after.today === (await dayKeyIn(page)))
    check('the plan made yesterday is today\'s', (await page.locator('.slot-name').first().textContent()) === 'Call the dentist')
    check('XP carries over', after.xp === 10)
    check('the cantrip is back, unfinished', after.days[after.today].cantrips.length === 1 && !after.days[after.today].cantrips[0].done)
    check('no page errors', errors.length === 0)
    await context.close()
  }

  /* ---------- a first-version save carries over ---------- */
  {
    const context = await browser.newContext({ viewport: { width: 400, height: 860 } })
    const old = JSON.stringify({
      version: 1,
      xpBanked: 200,
      spells: [{ id: 'a', name: 'Water the plants', tier: 1, ritual: false }],
      today: { date: '2020-01-01', prepared: [] },
      history: [],
    })
    await context.addInitScript((v) => {
      if (!localStorage.getItem('spell-slots/v1')) localStorage.setItem('spell-slots/v1', v)
    }, old)
    const page = await context.newPage()
    await page.goto(ORIGIN, { waitUntil: 'networkidle' })
    await page.getByRole('tab', { name: 'Spellbook' }).click()
    check('old spells are still there', await page.getByText('Water the plants').isVisible())
    check('the old save is left untouched', (await page.evaluate(() => localStorage.getItem('spell-slots/v1'))) === old)
    await context.close()
  }

  /* ---------- it installs, and runs with the network off ---------- */
  {
    const context = await browser.newContext({ viewport: { width: 400, height: 860 } })
    const page = await context.newPage()
    await page.goto(ORIGIN, { waitUntil: 'networkidle' })

    const controlling = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready
      if (!navigator.serviceWorker.controller) {
        await new Promise((r) =>
          navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }),
        )
      }
      return Boolean(reg.active)
    })
    check('the service worker is active and controlling', controlling)

    const manifest = await page.evaluate(async () =>
      (await fetch(document.querySelector('link[rel=manifest]').href)).json(),
    )
    check('the manifest is named', manifest.name === 'Spell Slots')
    check('it is installable standalone', manifest.display === 'standalone')
    check('it ships a maskable icon', manifest.icons.some((i) => i.purpose === 'maskable'))
    check(
      'it ships 192 and 512 icons',
      ['192x192', '512x512'].every((s) => manifest.icons.some((i) => i.sizes === s)),
    )

    await setUp(page)
    await page.getByRole('button', { name: /^Read five pages/ }).click()
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.waitForTimeout(300)
    await context.setOffline(true)
    await page.reload({ waitUntil: 'load' })
    await page.waitForTimeout(800)

    check('it renders with the network off', (await page.locator('.day-line').textContent()) === '1 of 1 spell cast')
    check(
      'progress survives an offline reload',
      (await page.locator('.slot.spent .slot-name').first().textContent()) === 'Read five pages',
    )
    await context.close()
  }
} finally {
  await browser?.close()
  server.kill()
}

for (const [name, ok] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`)
const failed = results.filter(([, ok]) => !ok).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
