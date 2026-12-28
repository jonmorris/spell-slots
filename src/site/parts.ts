/** What the website is called. The app's own name is in app/index.html and vite.config.ts. */
const NAME = 'Daily Spell Slots'

const LINKS = [
  ['features', 'Features'],
  ['spell-slots', 'Planning with spell slots'],
  ['habit-tracker-without-streaks', 'Habit tracking without streaks'],
] as const

const HEAD = `<meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#14111f" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${NAME}" />
    <meta property="og:image" content="https://dailyspellslots.com/link-picture.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Daily Spell Slots. Plan for the energy you actually have." />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
    <link rel="stylesheet" href="/src/site/site.css" />`

/** The parts every website page shares. vite.config.ts puts them in when it builds. */
export function sharedPart(part: 'head' | 'header' | 'footer', path: string, base: string, preview: boolean): string {
  const here = path.slice(1).replace('.html', '')
  const link = ([page, name]: readonly [string, string]) =>
    `<a href="${base}${page}"${page === here ? ' aria-current="page"' : ''}>${name}</a>`

  if (part === 'head') return HEAD
  if (part === 'header')
    return `<a class="skip" href="#main">Skip to main content</a>
    ${preview ? '<aside class="preview-note" aria-label="Preview"><b>Preview</b> The real site is at dailyspellslots.com.</aside>' : ''}
    <header class="top">
      <a class="brand" href="${base}"${here === 'index' ? ' aria-current="page"' : ''}><img src="${base}favicon.svg" alt="" width="36" height="36" />${NAME}</a>
      <nav aria-label="Website">${link(LINKS[0])}${link(['spell-slots', 'What are spell slots?'])}</nav>
      <a class="button small${here === 'index' ? ' second' : ''}" href="${base}app/">Open the app</a>
    </header>`
  return `<footer class="foot">
      <nav aria-label="More pages">${[...LINKS, ['privacy', 'Privacy'] as const].map(link).join('')}</nav>
    </footer>`
}
