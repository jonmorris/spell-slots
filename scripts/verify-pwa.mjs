// End-to-end checks that unit tests cannot cover: that the built app installs as
// a PWA, runs with the network switched off, and rolls the day over on its own.
// Run: npm run build:preview && npm run verify
import { spawn } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const PORT = 4179
// Honour BASE_PATH so a subpath deploy (GitHub Pages serves a project site from
// /<repo>/) can be verified exactly as it will be served.
const BASE = process.env.BASE_PATH ?? '/'
const SITE = `http://localhost:${PORT}${BASE}`
const ORIGIN = `${SITE}app/`
const CHROMIUM = [
  process.env.CHROMIUM_PATH,
  '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
].find((p) => p && existsSync(p))

const results = []
const check = (name, ok) => results.push([name, Boolean(ok)])

// Not through npx, which would leave the server running when it is stopped. Its input
// stays open, because the server stops itself when that closes, and the lock is off
// so these checks can run side by side, each on a port of its own.
const server = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], {
  stdio: ['pipe', 'ignore', 'ignore'],
  detached: false,
})

async function waitForServer(attempts = 40, url = ORIGIN) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url)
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

/** One of the sections in the bar at the bottom. */
const section = (page, name) => page.getByRole('navigation').getByRole('button', { name })

/** Long enough to cast a spell, which has to be held. */
const HOLD = { delay: 600 }

/** Walks the first session: two things to try, one prepared for today, one cantrip. */
async function setUp(page) {
  await page.getByRole('button', { name: 'Get started' }).click()
  await page.getByRole('button', { name: 'Skip for now' }).click()
  await page.getByRole('button', { name: 'Add your own' }).click()
  await page.getByLabel('Name something you’d like to do').fill('Read five pages')
  await page.getByRole('button', { name: 'Add “Read five pages”' }).click()
  await page.getByRole('button', { name: 'Do one load of laundry' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: /^Prepare a spell/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Read five pages/ }).click()
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: /^Home/ }).click()
  await page.getByRole('button', { name: 'Make the bed' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Go to Focus' }).click()
}

let browser

/** One group of checks. If it can't be finished, that fails and the others still run. */
const part = (name, run) => run().catch((e) => check(`${name}: gets to the end (${e.message.split('\n')[0]})`, false))

try {
  await waitForServer()
  browser = await chromium.launch({ executablePath: CHROMIUM })

  // Each has a browser context of its own, so they run side by side.
  await Promise.all([
    part('the date moves on by itself', async () => {
      const context = await browser.newContext({ viewport: { width: 400, height: 860 } })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.goto(ORIGIN, { waitUntil: 'networkidle' })
      await setUp(page)
      check('a new player starts with one prepared spell', (await page.locator('.day-line').textContent()) === '1 spell for today')

      await page.getByRole('button', { name: /^Read five pages/ }).click(HOLD)
      await page.getByRole('button', { name: 'Tomorrow' }).click()
      await page.getByRole('button', { name: /^Prepare a spell/ }).click()
      await page.getByRole('button', { name: 'New spell' }).click()
      await page.getByLabel('Name your new spell').fill('Call the dentist')
      await page.getByRole('button', { name: 'Add “Call the dentist”' }).click()
      await page.getByRole('button', { name: 'Done', exact: true }).click()
      await page.locator('.segments').getByRole('button', { name: 'Today', exact: true }).click()
      await page.waitForTimeout(300)

      const before = await read(page)
      // For the spell, the finished day and planning ahead.
      check('planning tomorrow and the first cast earn 17 XP and stay at level 1', before.xp === 17 && before.level === 1)
      await page.getByRole('button', { name: /^Read five pages/ }).click()
      check('undoing the cast takes its XP back', (await page.locator('.xp-text').textContent()) === '2 / 30 XP to level 2')
      await page.getByRole('button', { name: /^Read five pages/ }).click(HOLD)
      check('casting again gives it again', (await page.locator('.xp-text').textContent()) === '17 / 30 XP to level 2')
      await page.waitForTimeout(300)

      // A day later.
      await page.clock.install({ time: Date.now() + 24 * 60 * 60 * 1000 })
      await page.reload({ waitUntil: 'networkidle' })
      await page.waitForTimeout(500)
      const after = await read(page)
      check('the new day is today', after.today === (await dayKeyIn(page)))
      check('the plan made yesterday is today\'s', (await page.locator('.slot-name').first().textContent()) === 'Call the dentist')
      check('XP carries over', after.xp === 17)
      check('the cantrip is back, unfinished', after.days[after.today].cantrips.length === 1 && !after.days[after.today].cantrips[0].done)
      check('no page errors', errors.length === 0)
      await context.close()
    }),

    part('a refresh brings in a new version', async () => {
      // A copy of the build that can be changed, as a deploy would.
      const site = mkdtempSync(join(tmpdir(), 'spell-slots-'))
      cpSync('dist', site, { recursive: true })
      const port = PORT + 1
      // Not through npx, which would leave the server running when it is stopped.
      const copy = spawn('node_modules/.bin/vite', ['preview', '--port', String(port), '--strictPort', '--bypass-lock', '--outDir', site], { stdio: ['pipe', 'ignore', 'ignore'] })
      const deploy = (name) => {
        const edit = (file, from, to) => writeFileSync(join(site, file), readFileSync(join(site, file), 'utf8').replace(from, to))
        edit('app/index.html', /<title>.*<\/title>/, `<title>${name}</title>`)
        edit('sw.js', /(url:"app\/index\.html",revision:")[^"]*/, `$1${name}`)
      }
      const context = await browser.newContext()
      try {
        const url = `http://localhost:${port}${BASE}app/`
        await waitForServer(40, url)
        const page = await context.newPage()
        let loads = 0
        page.on('load', () => loads++)
        await page.goto(url, { waitUntil: 'networkidle' })
        await page.waitForFunction(() => navigator.serviceWorker.controller)
        await page.waitForTimeout(500)
        check('a first visit loads once', loads === 1)

        deploy('second')
        await page.reload()
        check('one refresh shows the new version', await page.waitForFunction(() => document.title === 'second', null, { timeout: 8000 }).then(() => true, () => false))
        await page.waitForTimeout(500)
        check('and loads it only once', loads === 3)

        deploy('third')
        await page.reload()
        await page.keyboard.press('Tab')
        await page.waitForTimeout(3000)
        check('a new version never reloads the app while it is in use', loads === 4 && (await page.title()) === 'second')
        await page.reload()
        check('and shows on the next refresh', (await page.title()) === 'third')
      } finally {
        await context.close()
        copy.kill()
        rmSync(site, { recursive: true, force: true })
      }
    }),

    part('setup always ends on Focus', async () => {
      const context = await browser.newContext({ viewport: { width: 400, height: 860 } })
      const page = await context.newPage()
      const onToday = async () =>
        (await section(page, 'Focus').getAttribute('aria-current')) === 'page' &&
        (await page.getByRole('region', { name: 'Prepared spells' }).isVisible())
      await page.goto(ORIGIN, { waitUntil: 'networkidle' })
      await setUp(page)
      check('first setup ends on Focus', await onToday())
      await section(page, 'Character').click()
      await page.getByRole('button', { name: 'Settings' }).click()
      await page.getByRole('button', { name: 'Start over' }).click()
      await page.getByRole('button', { name: 'Erase everything' }).click()
      await setUp(page)
      check('setup after starting over ends on Focus', await onToday())
      await context.close()
    }),

    part('a first-version save carries over', async () => {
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
      await section(page, 'Spellbook').click()
      check('old spells are still there', await page.getByText('Water the plants').isVisible())
      check('the old save is left untouched', (await page.evaluate(() => localStorage.getItem('spell-slots/v1'))) === old)
      await context.close()
    }),

    part('the concentration timer counts while the app is closed', async () => {
      const context = await browser.newContext({ viewport: { width: 400, height: 860 } })
      const page = await context.newPage()
      await page.goto(ORIGIN, { waitUntil: 'networkidle' })
      await setUp(page)
      await page.getByRole('button', { name: 'Change Read five pages' }).click()
      await page.getByRole('button', { name: 'Concentrate on this' }).click()
      await page.getByRole('button', { name: 'Start a timer' }).click()
      await page.waitForTimeout(300)
      await page.close()
      await new Promise((r) => setTimeout(r, 2200))

      const reopened = await context.newPage()
      await reopened.goto(ORIGIN, { waitUntil: 'networkidle' })
      check('Today shows the whole plan while concentrating', await reopened.getByText('1 spell for today').isVisible())
      await reopened.getByRole('button', { name: 'Back to Read five pages' }).click()
      const shown = await reopened.getByRole('timer').textContent()
      check(`the timer counted while closed (${shown})`, /^00:(0[2-9]|[1-5]\d)$/.test(shown))
      await reopened.getByRole('button', { name: 'Cast', exact: true }).click()
      await reopened.waitForTimeout(300)
      check('casting ends concentration', (await read(reopened)).concentration === null)
      await context.close()
    }),

    part('a save from before the newer abilities opens unchanged', async () => {
      const context = await browser.newContext({ viewport: { width: 400, height: 860 } })
      const page = await context.newPage()
      await page.goto(ORIGIN, { waitUntil: 'networkidle' })
      const today = await dayKeyIn(page)
      const saved = {
        version: 2, onboarded: true, today, enrolledOn: today, planWhen: 'evening', cantrips: [],
        spells: [{
          id: 's', name: 'Water the plants', notes: '', due: null, recurrence: { kind: 'daily' }, cue: '', fallback: '',
          ladder: null, target: 1, catalogId: null, archived: false, createdAt: 0, doneOn: null, declinedTarget: 0,
        }],
        days: { [today]: { date: today, routines: [{ spellId: 's', name: 'Water the plants', done: false, doneAt: null }], cantrips: [], extras: [], items: [
          { id: 'i', spellId: 's', name: 'Water the plants', cue: '', target: null, tier: null, done: false, doneAt: null },
        ] } },
        xp: 640, awarded: [], level: 8, levelLog: [{ level: 8, date: today }], seenLevel: 8, preferredLimit: null,
        settings: { reduceMotion: false },
      }
      // Leaving the page writes nothing, so what is stored here is what the reload reads.
      await page.evaluate((s) => localStorage.setItem('spell-slots/v2', JSON.stringify(s)), saved)
      await page.reload({ waitUntil: 'networkidle' })
      const after = await read(page)
      check('an earlier save keeps its plan, level and progress', JSON.stringify([after.days[today].items, after.xp, after.level]) === JSON.stringify([saved.days[today].items, 1573, 8]))
      check('its spells no longer repeat', after.spells.length === 1 && !('recurrence' in after.spells[0]) && !('routines' in after.days[today]))
      await section(page, 'Character').click()
      check('a player past level 6 is offered records', await page.getByRole('region', { name: 'New ability: Personal records' }).isVisible())
      check('nothing is on before it is enabled', (await page.getByRole('heading', { name: 'Personal records' }).count()) === 1)
      await page.getByRole('button', { name: 'Turn on' }).click()
      check('the next ability is offered after the first is answered', await page.getByRole('region', { name: 'New ability: Mastery review' }).isVisible())
      await context.close()
    }),

    part('the debug buttons never cost the real save', async () => {
      const context = await browser.newContext({ viewport: { width: 400, height: 860 } })
      const page = await context.newPage()
      await page.goto(ORIGIN, { waitUntil: 'networkidle' })
      await setUp(page)
      await page.waitForTimeout(300)
      const before = await read(page)
      await section(page, 'Character').click()
      await page.getByRole('button', { name: 'Settings' }).click()
      for (let i = 0; i < 6; i++) {
        await page.getByRole('button', { name: 'Fill the XP bar' }).click()
        await page.getByRole('button', { name: 'Level up', exact: true }).click()
        await page.getByRole('button', { name: 'Continue' }).click()
      }
      check('six debug level ups reach level 7', (await read(page)).level === 7)
      await page.locator('.segments').getByRole('button', { name: 'Profile', exact: true }).click()
      check('its ability is offered', await page.getByRole('region', { name: /^New ability/ }).isVisible())
      await page.getByRole('button', { name: 'Settings' }).click()
      for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Next day', exact: true }).click()
      // Coming back into view checks the real date.
      await page.evaluate(() => window.dispatchEvent(new Event('focus')))
      await page.reload({ waitUntil: 'networkidle' })
      const ahead = await read(page)
      check('two debug days stay ahead of the real date', Math.round((Date.parse(ahead.today) - Date.parse(before.today)) / 864e5) === 2)
      await section(page, 'Focus').click()
      check('Today is empty again on the new day', await page.getByText('Your spellbook is open').isVisible())
      await page.getByRole('button', { name: /^Same as/ }).first().click()
      await page.getByRole('button', { name: 'Done', exact: true }).click()
      await page.waitForTimeout(300)
      const carried = (await read(page)).days[ahead.today].items.map((i) => i.name).join()
      check('an earlier day\'s spells can be carried over', carried === 'Read five pages')
      await section(page, 'Character').click()
      await page.getByRole('button', { name: 'Settings' }).click()
      if (process.env.SHOT) await page.getByRole('heading', { name: 'Debug' }).locator('../..').screenshot({ path: process.env.SHOT })
      const level = page.getByLabel('Level', { exact: true })
      await level.selectOption('20')
      await page.waitForTimeout(300)
      check('the debug picker goes straight to max level', (await read(page)).level === 20)
      if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace('.png', '-max.png') })
      await level.selectOption('3')
      await page.waitForTimeout(300)
      check('and back down to level 3', (await read(page)).level === 3)
      await level.selectOption('20')
      await page.getByRole('button', { name: 'Put my save back' }).click()
      await page.waitForTimeout(300)
      check('the real save comes back exactly', JSON.stringify(await read(page)) === JSON.stringify(before))
      check('nothing is left set aside', await page.getByRole('button', { name: 'Put my save back' }).isDisabled())
      await context.close()
    }),

    part('a multi-day spell, from the editor to finished', async () => {
      const context = await browser.newContext({ viewport: { width: 400, height: 860 } })
      const page = await context.newPage()
      await page.goto(ORIGIN, { waitUntil: 'networkidle' })
      const today = await dayKeyIn(page)
      const saved = {
        version: 2, onboarded: true, today, enrolledOn: today, planWhen: 'evening', cantrips: [], spells: [], days: {},
        xp: 99999, awarded: [], level: 20, levelLog: [{ level: 20, date: today }], seenLevel: 20, preferredLimit: null,
        settings: { reduceMotion: true }, abilities: { goals: 'on' },
      }
      await page.evaluate((s) => localStorage.setItem('spell-slots/v2', JSON.stringify(s)), saved)
      await page.reload({ waitUntil: 'networkidle' })
      await section(page, 'Spellbook').click()
      await page.getByRole('button', { name: 'New spell, ward or cantrip', exact: true }).click()
      await page.getByRole('dialog').getByRole('button', { name: /^Spell/ }).click()
      await page.getByLabel('Name', { exact: true }).fill('Read a novel')
      await page.getByText('More options').click()
      await page.getByLabel('Takes several days').check()
      await page.getByLabel('In total').fill('320')
      await page.getByLabel('Done so far').fill('300')
      await page.getByLabel('Each session').fill('20')
      await page.locator('.sheet-actions .btn.primary').click()
      await section(page, 'Focus').click()
      await page.getByRole('button', { name: /^Prepare a spell/ }).click()
      await page.getByRole('dialog').getByRole('button', { name: /Read a novel/ }).click()
      await page.getByRole('button', { name: 'Done', exact: true }).click()
      await page.locator('.slot.filled button').first().click(HOLD)
      await page.getByRole('button', { name: 'Cast', exact: true }).click()
      check('reaching the total asks before finishing', (await read(page)).accomplishments.length === 0)
      await page.getByRole('button', { name: 'Yes, finish it', exact: true }).click()
      check('finishing is recorded once', (await read(page)).accomplishments.length === 1)
      await context.close()
    }),

    part('doing a starter spell enough earns the next tier', async () => {
      const context = await browser.newContext({ viewport: { width: 400, height: 860 } })
      const page = await context.newPage()
      await page.goto(ORIGIN, { waitUntil: 'networkidle' })
      await setUp(page)
      await section(page, 'Spellbook').click()
      await page.getByRole('button', { name: 'Skill tree', exact: true }).click()
      await page.getByRole('button', { name: /^Walk 20 minutes.*, tier 2, locked$/ }).click()
      check('a locked spell says what it takes', await page.getByText('Do “Walk 10 minutes” on 5 days to open this.').isVisible())
      await page.getByRole('button', { name: 'See Walk 10 minutes' }).click()
      await page.getByRole('button', { name: 'Add to Spellbook' }).click()
      check('an added spell is marked on the tree', await page.getByRole('button', { name: /^Walk 10 minutes.*, tier 1, in your Spellbook$/ }).isVisible())
      const added = page.getByRole('button', { name: /^Walk 10 minutes.*in your Spellbook/ })
      await added.click()
      await page.getByRole('button', { name: 'Prepare for tomorrow' }).click()
      await page.getByRole('button', { name: 'Put back' }).click()
      check('a spell can be unprepared from the tree', await page.getByRole('button', { name: 'Prepare for tomorrow' }).isVisible())
      await page.getByRole('button', { name: 'Take out of Spellbook' }).click()
      await page.getByRole('button', { name: /^Walk 10 minutes.*open to add/ }).click()
      await page.getByRole('button', { name: 'Add to Spellbook' }).click()
      check('a spell taken out can be added again', await added.isVisible())
      await page.waitForTimeout(300)

      // Four earlier days of walking, and today's one left to do.
      const saved = await read(page)
      const walk = saved.spells.find((s) => s.catalogId === 'walk')
      const item = (id, done) => ({ id, spellId: walk.id, name: walk.name, cue: '', target: null, tier: null, done, doneAt: null })
      for (const date of ['2026-01-05', '2026-01-09', '2026-02-02', '2026-02-20'])
        saved.days[date] = { date, items: [item(date, true)], cantrips: [], extras: [] }
      saved.days[saved.today].items = [item('now', false)]
      await page.evaluate((s) => localStorage.setItem('spell-slots/v2', JSON.stringify(s)), saved)
      await page.reload({ waitUntil: 'networkidle' })
      await section(page, 'Focus').click()
      const offer = page.getByRole('group', { name: 'Ready for Walk 20 minutes?' })
      check('four days are not enough', (await offer.count()) === 0)
      await page.getByRole('button', { name: /^Walk 10 minutes/ }).click(HOLD)
      check('the fifth day earns it', await offer.isVisible())
      await offer.getByRole('button', { name: 'See it' }).click()
      await page.getByRole('button', { name: 'Yes, tomorrow' }).click()
      await page.waitForTimeout(300)
      check('both spells are kept', (await read(page)).spells.filter((s) => /^walk/.test(s.catalogId)).length === 2)
      const moved = await read(page)
      const tomorrow = Object.values(moved.days).find((d) => d.date > moved.today)
      check('moving up prepares the harder one for tomorrow', tomorrow?.items.map((i) => i.name).join() === 'Walk 20 minutes')
      check('it is offered once', (await offer.count()) === 0)
      await context.close()
    }),

    part('a skill point opens a book', async () => {
      const context = await browser.newContext({ viewport: { width: 400, height: 860 } })
      const page = await context.newPage()
      await page.goto(ORIGIN, { waitUntil: 'networkidle' })
      await setUp(page)
      await page.waitForTimeout(300)
      const saved = await read(page)
      Object.assign(saved, { xp: 90, level: 3, seenLevel: 3 })
      await page.evaluate((s) => localStorage.setItem('spell-slots/v2', JSON.stringify(s)), saved)
      await page.reload({ waitUntil: 'networkidle' })
      await section(page, 'Spellbook').click()
      await page.getByRole('button', { name: 'Skill tree', exact: true }).click()
      check('levels already gained count as points', await page.getByText('2 skill points', { exact: true }).isVisible())
      await page.getByRole('button', { name: 'Craft', exact: true }).click()
      await page.getByRole('button', { name: /^Making.*, book/ }).click()
      check('a book can need a level', await page.getByRole('button', { name: 'Opens at level 5' }).isDisabled())
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Vitality', exact: true }).click()
      await page.getByRole('button', { name: /^Endurance.*, book/ }).click()
      await page.getByRole('button', { name: 'Open for 1 point' }).click()
      check('opening it spends the point', await page.getByText('1 skill point', { exact: true }).isVisible())
      await page.getByRole('button', { name: /^Take a fitness class.*, tier 2, open/ }).click()
      await page.getByRole('button', { name: 'Add to Spellbook' }).click()
      await page.waitForTimeout(300)
      check('an opened book’s spells can be added', (await read(page)).spells.some((s) => s.catalogId === 'class'))
      await page.getByRole('button', { name: /^Run for 20 minutes.*, tier 3, locked$/ }).click()
      await page.getByRole('button', { name: 'I can already do this' }).click()
      check('a harder spell opens for someone who can already do it', await page.getByRole('button', { name: /^Run for 20 minutes.*in your Spellbook$/ }).isVisible())
      check('and so do the ones below it', await page.getByRole('button', { name: /^Run 5 minutes.*open to add$/ }).isVisible())
      await context.close()
    }),

    part('a screen that breaks', async () => {
      const context = await browser.newContext({ viewport: { width: 400, height: 860 }, acceptDownloads: true })
      const page = await context.newPage()
      await page.goto(ORIGIN, { waitUntil: 'load' })
      await setUp(page)
      await page.getByRole('button', { name: /^Read five pages/ }).click(HOLD)
      await page.waitForTimeout(300)
      const stored = () => page.evaluate(() => localStorage.getItem('spell-slots/v2'))
      const before = await stored()
      // Only Character writes XP this way, so only drawing that fails.
      await page.evaluate(() => { Number.prototype.toLocaleString = () => { throw new TypeError('broken on purpose') } })
      await page.getByRole('navigation').getByRole('button', { name: 'Character' }).click()
      check('a broken screen says so instead of going blank', await page.getByRole('heading', { name: 'Something went wrong' }).isVisible())
      check('and moves the keyboard to it', await page.evaluate(() => document.activeElement.tagName === 'H1'))
      check('the save is as it was', (await stored()) === before)
      const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export backup' }).click()])
      check('it can be exported from there', readFileSync(await download.path(), 'utf8') === before)
      await page.getByRole('button', { name: 'Report a problem' }).click()
      check('a report has the error, and nothing from the save',
        /broken on purpose/.test(await page.getByRole('dialog').innerText()) && !/Read five pages/.test(await page.getByRole('dialog').innerText()))
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Reload' }).click()
      await page.getByText('Done. Take a long rest.').waitFor()
      check('reloading opens Focus with everything there', (await stored()) === before)

      // One that breaks as soon as the app opens.
      const broken = await page.evaluate(() => {
        const save = JSON.parse(localStorage.getItem('spell-slots/v2'))
        for (const i of save.days[save.today].items) i.name = { not: 'text' }
        return JSON.stringify(save)
      })
      await context.addInitScript((s) => localStorage.setItem('spell-slots/v2', s), broken)
      await page.goto('about:blank')
      await page.goto(ORIGIN, { waitUntil: 'load' })
      await page.getByRole('heading', { name: 'Something went wrong' }).waitFor()
      check('a save that can’t be shown is never written over', (await stored()) === broken)
      await context.close()
    }),

    part('it installs, and runs with the network off', async () => {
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
      check('the manifest is named', manifest.name.startsWith('Spell Slots'))
      check('it is installable standalone', manifest.display === 'standalone')
      check('it ships a maskable icon', manifest.icons.some((i) => i.purpose === 'maskable'))
      check(
        'it ships 192 and 512 icons',
        ['192x192', '512x512'].every((s) => manifest.icons.some((i) => i.sizes === s)),
      )

      await setUp(page)
      await page.getByRole('button', { name: /^Read five pages/ }).click(HOLD)
      await page.waitForTimeout(300)
      await context.setOffline(true)
      await page.reload({ waitUntil: 'load' })
      await page.waitForTimeout(800)

      check('it renders with the network off', (await page.locator('.day-line').textContent()) === 'Done. Take a long rest.')
      check(
        'progress survives an offline reload',
        (await page.locator('.slot.spent .slot-name').first().textContent()) === 'Read five pages',
      )
      // Copies installed before the app moved to /app/ open the site's first page.
      await page.goto(SITE, { waitUntil: 'load' })
      check('a copy installed before the app moved still opens it offline', (await page.locator('.day-line').textContent()) === 'Done. Take a long rest.')
      await context.setOffline(false)
      const appOpened = () => page.locator('.day-line').textContent({ timeout: 8000 }).then((t) => t === 'Done. Take a long rest.', () => false)
      await context.route(SITE, () => {}) // Never answers, as on a train.
      await page.goto(SITE, { waitUntil: 'load' })
      check('and on a connection that hangs', await appOpened())
      await context.unroute(SITE)
      await context.route(SITE, (route) => route.fulfill({ status: 503, body: 'Down' }))
      await page.goto(SITE, { waitUntil: 'load' })
      check('and when the site answers with an error', await appOpened())
      await context.unroute(SITE)
      await page.goto(SITE, { waitUntil: 'load' })
      check('the first page is the website in a browser', await page.getByRole('heading', { level: 1, name: 'Plan for the energy you actually have' }).isVisible())
      const saved = await read(page)
      await page.getByRole('button', { name: 'Cook dinner at home' }).click()
      await page.getByRole('button', { name: 'Cast spell' }).click()
      check('finishing the sample day leaves the player’s save alone', saved && JSON.stringify(await read(page)) === JSON.stringify(saved))
      await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
      await page.goto(SITE)
      await page.waitForURL(ORIGIN)
      check('and the app in an installed copy, with its save', (await page.locator('.day-line').textContent()) === 'Done. Take a long rest.')
      await context.close()
    }),
  ])
} finally {
  await browser?.close()
  server.kill()
}

for (const [name, ok] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`)
const failed = results.filter(([, ok]) => !ok).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
