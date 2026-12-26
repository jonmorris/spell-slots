// Draws the picture people see when the link is shared, public/link-picture.png.
// It uses whatever sans-serif font the machine has, so look at it after running this.
// Run: npm run link-picture
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const PUBLIC = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public')
const icon = readFileSync(resolve(PUBLIC, 'icons', 'icon-512.png')).toString('base64')
const executablePath = [process.env.CHROMIUM_PATH].find((p) => p && existsSync(p))

const browser = await chromium.launch({ executablePath })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.setContent(`<style>
  body { margin: 0; height: 630px; box-sizing: border-box; padding: 0 88px; display: flex; align-items: center; gap: 72px;
    background: #14111f; color: #f0edf9; font-family: system-ui, sans-serif; }
  img { width: 300px; flex: none; }
  h1 { margin: 0; font-size: 80px; font-weight: 600; line-height: 1.08; }
  p { margin: 28px 0 0; font-size: 36px; color: #aca4c4; }
  b { font-weight: 600; color: #f5c26b; }
</style>
<img src="data:image/png;base64,${icon}">
<div><h1>Even wizards run out of spells</h1><p><b>Spell Slots</b><br>A daily planner with a limit</p></div>`)
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: resolve(PUBLIC, 'link-picture.png') })
await browser.close()
