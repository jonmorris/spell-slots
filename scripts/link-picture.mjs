// Draws the picture people see when the link is shared, public/link-picture.png.
// Run: npm run link-picture
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const icon = readFileSync(resolve(ROOT, 'public/icons/icon-512.png')).toString('base64')
const grenze = readFileSync(resolve(ROOT, 'src/site/fonts/site-grenze-600.woff2')).toString('base64')
const tokens = readFileSync(resolve(ROOT, 'src/tokens.css'), 'utf8')
const executablePath = [process.env.CHROMIUM_PATH].find((p) => p && existsSync(p))

const browser = await chromium.launch({ executablePath })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.setContent(`<style>
  ${tokens}
  @font-face { font-family: Grenze; src: url(data:font/woff2;base64,${grenze}) format('woff2'); font-weight: 600; }
  body { margin: 0; height: 630px; display: grid; align-content: center; justify-items: center; gap: 40px;
    background: radial-gradient(ellipse at 50% 0, var(--surface-3), transparent 80%), var(--bg); color: var(--text); }
  p { margin: 0; display: flex; align-items: center; gap: 18px; font: 600 44px system-ui, sans-serif; letter-spacing: -0.025em; }
  img { width: 96px; border-radius: 22px; }
  h1 { margin: 0; font: 600 114px/1.01 Grenze, Georgia, serif; letter-spacing: -0.01em; text-align: center; }
  em { font-style: normal; color: var(--gold); }
</style>
<p><img src="data:image/png;base64,${icon}" alt="">Daily Spell Slots</p>
<h1>Plan for the energy<br>you <em>actually have</em></h1>`)
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: resolve(ROOT, 'public/link-picture.png') })
await browser.close()
