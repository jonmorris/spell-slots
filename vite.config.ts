import { execFileSync } from 'node:child_process'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { CONTACT } from './src/contact.ts'
import { sharedPart } from './src/site/parts.ts'

/**
 * What the built page may load and talk to: only itself. Typed or imported text can't run as
 * code, and nothing can be sent anywhere, whatever a mistake or a bad package tries.
 * A feature that needs a server has to add its address here, which is the point.
 */
const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

/** Only in the build: the development server puts its own scripts in the page. */
const contentPolicy: Plugin = {
  name: 'content-policy',
  apply: 'build',
  transformIndexHtml: (_, { path }) => {
    // The website has a font for its headings, which the app doesn't.
    const content = path.startsWith('/app/') ? POLICY : `${POLICY}; font-src 'self'`
    return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content }, injectTo: 'head-prepend' }]
  },
}

// Set BASE_PATH=/repo-name/ when deploying to a project GitHub Pages site.
const base = process.env.BASE_PATH ?? '/'

/** The preview on GitHub Pages. Anything not told otherwise is the real site. See src/preview.ts. */
const PREVIEW = process.env.PREVIEW === '1'

/** The commit it was built from, so a reported problem can be traced to it. */
function version(): string {
  try {
    return execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8' }).trim()
  } catch {
    return 'unknown'
  }
}

/** Puts the contact address on the privacy page, and leaves its section out while there is none. */
const contactAddress: Plugin = {
  name: 'contact-address',
  transformIndexHtml: (html) =>
    html.replace(/ *<!-- contact -->([\s\S]*?)<!-- \/contact -->\n/, (_, section: string) => (CONTACT ? section.replaceAll('%CONTACT%', CONTACT) : '')),
}

/** Search engines get one address for each page, and are asked to leave the preview out. */
const forSearch: Plugin = {
  name: 'for-search',
  apply: 'build',
  transformIndexHtml(html, { path }) {
    if (PREVIEW)
      return {
        html: html
          .replace('<title>', '<title>Preview: ')
          .replace('apple-mobile-web-app-title" content="Spell Slots"', 'apple-mobile-web-app-title" content="Slots preview"'),
        tags: [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex' }, injectTo: 'head' }],
      }
    if (path === '/404.html') return
    const address = path.slice(1).replace('index.html', '').replace('.html', '')
    return [{ tag: 'link', attrs: { rel: 'canonical', href: `https://dailyspellslots.com/${address}` }, injectTo: 'head' }]
  },
}

/** The website's pages. The app has a folder of its own, app/. */
const PAGES = ['index', 'features', 'spell-slots', 'habit-tracker-without-streaks', 'privacy', '404']

/**
 * Puts the parts every website page shares (src/site/parts.ts) where a page says <!-- head -->,
 * <!-- header --> or <!-- footer -->.
 */
const websiteParts: Plugin = {
  name: 'website-parts',
  transformIndexHtml: {
    order: 'pre',
    handler: (html, { path }) => html.replace(/<!-- (head|header|footer) -->/g, (_, part: 'head' | 'header' | 'footer') => sharedPart(part, path, base, PREVIEW)),
  },
}

/** Only the app can be installed, so the website's pages don't point at its manifest. */
const manifestOnlyInApp: Plugin = {
  name: 'manifest-only-in-app',
  enforce: 'post',
  transformIndexHtml: {
    order: 'post',
    handler: (html, { path }) => (path.startsWith('/app/') ? html : html.replace(/\s*<link rel="manifest"[^>]*>/, '')),
  },
}

export default defineConfig(({ command }) => ({
  base,
  define: { __PREVIEW__: PREVIEW || command === 'serve', __VERSION__: JSON.stringify(version()) },
  build: { rollupOptions: { input: ['app/index.html', ...PAGES.map((page) => `${page}.html`)] } },
  plugins: [
    react(),
    contentPolicy,
    contactAddress,
    forSearch,
    websiteParts,
    VitePWA({
      registerType: 'autoUpdate',
      // Registered in src/refresh.ts, so that visiting the website keeps nothing on a device.
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      workbox: {
        // A new version takes over at once. The plugin only sets these when it does the registering.
        skipWaiting: true,
        clientsClaim: true,
        // Shows reminders when they arrive.
        importScripts: ['reminders-sw.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // The app and the privacy page. The rest of the website always comes from the network.
        globIgnores: ['link-picture.png', 'open-app.js', 'reminders-sw.js', 'assets/site-*', ...PAGES.filter((page) => page !== 'privacy').map((page) => `${page}.html`)],
        // Everything lives on-device, so the shell is all we need to cache.
        navigateFallback: `${base}app/index.html`,
        navigateFallbackAllowlist: [new RegExp(`^${base}app(/|$)`)],
        runtimeCaching: [
          {
            // A copy installed before the app moved opens the site's first page. Online, that page
            // passes it on to the app. Offline, it gets the app right there.
            urlPattern: ({ request, sameOrigin, url }) =>
              sameOrigin && request.mode === 'navigate' && url.href.split(/[?#]/)[0] === (self as any).registration.scope,
            handler: 'NetworkFirst',
            options: {
              // On a weak connection, or one that answers with an error, the saved app is better than a wait.
              networkTimeoutSeconds: 3,
              plugins: [{
                // Nothing is kept: what counts as the saved copy is the app, which already is.
                cacheWillUpdate: async () => null,
                cachedResponseWillBeUsed: async () =>
                  caches.match(`${(self as any).registration.scope}app/index.html`, { ignoreSearch: true }),
                fetchDidSucceed: async ({ response }) => {
                  if (!response.ok) throw new Error('No page')
                  return response
                },
              }],
            },
          },
        ],
      },
      manifest: {
        name: PREVIEW ? 'Spell Slots preview' : 'Spell Slots',
        short_name: PREVIEW ? 'Slots preview' : 'Spell Slots',
        description:
          'A daily planner with a limit. You get a few slots a day. Put one thing that matters in each.',
        theme_color: '#14111f',
        background_color: '#14111f',
        display: 'standalone',
        // The address it was first installed from, so phones see the same app and not a second one.
        id: base,
        start_url: `${base}app/`,
        scope: base,
        categories: ['productivity', 'lifestyle'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
    manifestOnlyInApp,
  ],
  test: {
    globals: true,
    environment: 'node',
  },
}))
