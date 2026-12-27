// Checks that what someone writes in the built app stays on their device: nothing goes to
// another address, only the known saves are kept, the page's own policy blocks the rest,
// a backup can't run code, and erasing leaves nothing behind.
// Run: npm run build:preview && npm run verify:privacy
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

const PORT = 4185
const BASE = process.env.BASE_PATH ?? '/'
const SITE = `http://localhost:${PORT}${BASE}`
const ORIGIN = `${SITE}app/`
const CHROMIUM = [process.env.CHROMIUM_PATH].find((p) => p && existsSync(p))
const SAVE = 'spell-slots/v2'
/** Everything the app may keep. A new key belongs here only once erasing deals with it too. */
const KNOWN = [SAVE, 'spell-slots/v1', 'spell-slots/before-debug', 'spell-slots/unreadable']
const SECRET = 'Call the clinic about the results'

const results = []
const check = (name, ok, detail = '') => results.push([name, Boolean(ok), detail])

// Not through npx, which would leave the server running when it is stopped. Its input
// stays open, because the server stops itself when that closes, and the lock is off
// so these checks can run side by side, each on a port of its own.
const server = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: ['pipe', 'ignore', 'ignore'] })

async function waitForServer(attempts = 40) {
  for (let i = 0; i < attempts; i++) {
    try {
      if ((await fetch(ORIGIN)).ok) return
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('preview server never came up')
}

let browser
try {
  await waitForServer()
  browser = await chromium.launch({ executablePath: CHROMIUM })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', acceptDownloads: true })
  const requests = []
  // The whole context, so what the service worker asks for counts too.
  context.on('request', (r) => requests.push({ url: r.url(), method: r.method(), body: r.postData() ?? '' }))
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const blocked = []
  page.on('console', (m) => { if (/content security policy/i.test(m.text())) blocked.push(m.text()) })
  const button = (name, exact = false) => page.getByRole('button', { name, exact })
  const section = (name) => page.getByRole('navigation').getByRole('button', { name })

  /* ---------- a first session, with something private written down ---------- */
  await page.goto(ORIGIN, { waitUntil: 'load' })
  await button('Get started').click()
  await button('Skip for now').click()
  await button('Add your own').click()
  await page.getByLabel('Name something you’d like to do').fill(SECRET)
  await button(`Add “${SECRET}”`).click()
  await button('Next').click()
  await button('Skip for now').click()
  await button(/^Home/).click()
  await button('Make the bed').click()
  await button('Next').click()
  await button('Next').click()
  await button('Go to Focus').click()
  await button('No thanks').click()
  // The first day has no side quest, so they started a day earlier.
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), enrolledOn: '2026-01-01' })), SAVE)
  await page.reload({ waitUntil: 'load' })
  await button('Write your own').click()
  await page.getByLabel('What is it?').fill(SECRET)
  await page.keyboard.press('Enter')
  await section('Spellbook').click()
  await button('Quests').click()
  await page.getByRole('button', { name: /^Quest / }).click()
  await button('Start from scratch').click()
  await page.getByLabel('Name').fill(SECRET)
  await page.getByLabel('Add a task').fill(SECRET)
  await button('Create quest').click()
  await page.getByRole('button', { name: /^Campaign/ }).click()
  await page.getByRole('button', { name: /^A calmer house/ }).click()
  await button('Start today').click()
  for (const name of ['Spellbook', 'Character']) {
    await section(name).click()
    for (const tab of await page.locator('.segments').first().getByRole('button').all()) await tab.click()
  }
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload({ waitUntil: 'load' })

  const outside = requests.filter((r) => !r.url.startsWith(SITE) && !r.url.startsWith('blob:') && !r.url.startsWith('data:'))
  check('nothing is asked of another address', outside.length === 0, outside.map((r) => r.url).join(', '))
  const sent = requests.filter((r) => r.method !== 'GET' || r.body || decodeURIComponent(r.url.replaceAll('+', ' ')).includes(SECRET))
  check('nothing is sent anywhere', sent.length === 0, sent.map((r) => `${r.method} ${r.url}`).join(', '))
  check('the app itself needs nothing the policy blocks', blocked.length === 0, blocked.join('\n        '))

  const kept = await page.evaluate(() => ({ keys: Object.keys(localStorage), cookies: document.cookie }))
  const unknown = kept.keys.filter((k) => !KNOWN.includes(k))
  check('only the known saves are kept', unknown.length === 0 && kept.keys.includes(SAVE), unknown.join(', '))
  check('there are no cookies', kept.cookies === '' && (await context.cookies()).length === 0)

  /* ---------- the policy holds ---------- */
  const tries = await page.evaluate(async () => {
    const say = (e) => new Promise((resolve) => { e.onload = () => resolve('loaded'); e.onerror = () => resolve('blocked') })
    const img = new Image()
    const image = say(img)
    img.src = 'https://example.com/a.png'
    const script = document.createElement('script')
    script.textContent = 'window.ran = true'
    document.body.append(script)
    return {
      fetch: await fetch('https://example.com/', { mode: 'no-cors' }).then(() => 'sent', () => 'blocked'),
      image: await image,
      script: window.ran ? 'ran' : 'blocked',
    }
  })
  // Without internet the first two fail anyway, so the policy itself has to have said no.
  check('the policy blocks sending, outside pictures and added code',
    Object.values(tries).every((v) => v === 'blocked') && ['connect-src', 'img-src', 'script-src'].every((d) => blocked.some((b) => b.includes(d))),
    `${JSON.stringify(tries)} ${blocked.join(' | ')}`)

  /* ---------- backups ---------- */
  await section('Character').click()
  await button('Settings').click()
  const [download] = await Promise.all([page.waitForEvent('download'), button('Export backup').click()])
  const backup = JSON.parse(await readFile(await download.path(), 'utf8'))
  check('a backup can be saved', JSON.stringify(backup).includes(SECRET))

  const bringIn = async (save) => {
    await page.locator('input[type=file]').setInputFiles({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(save)) })
    await page.waitForTimeout(150)
  }
  const refused = page.getByText('or it’s damaged')
  const before = await page.evaluate((k) => localStorage.getItem(k), SAVE)
  await bringIn({ ...backup, spells: [{ ...backup.spells[0], name: { not: 'text' } }] })
  check('a damaged backup is turned away and changes nothing',
    (await refused.isVisible()) && before === await page.evaluate((k) => localStorage.getItem(k), SAVE))

  const code = '<img src=x onerror="window.ran=true"><script>window.ran=true</script>'
  await bringIn({ ...backup, spells: backup.spells.map((s) => ({ ...s, name: code, notes: code })), quests: backup.quests.map((q) => ({ ...q, name: code })), runs: backup.runs.map((r) => ({ ...r, name: code })) })
  await section('Spellbook').click()
  await page.getByText(code).first().click()
  await page.waitForTimeout(150)
  check('code in a backup is only ever shown as text', !(await refused.isVisible()) && !(await page.evaluate(() => window.ran)))
  await page.keyboard.press('Escape')

  /* ---------- erasing ---------- */
  await page.evaluate((secret) => {
    localStorage.setItem('spell-slots/v1', secret)
    localStorage.setItem('spell-slots/unreadable', secret)
  }, SECRET)
  await section('Character').click()
  await button('Settings').click()
  await button('Start over').click()
  await button('Erase everything').click()
  await button('Get started').waitFor()
  const left = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))
  check('erasing leaves nothing that was written', !left.includes(SECRET) && !left.includes('onerror'), left)
} catch (e) {
  check('gets to the end', false, e.message.split('\n').slice(0, 4).join('\n        '))
} finally {
  await browser?.close()
  server.kill()
}

for (const [name, ok, detail] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `\n        ${detail}`}`)
const failed = results.filter(([, ok]) => !ok).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
