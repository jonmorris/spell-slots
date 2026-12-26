import { execFileSync } from 'node:child_process'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { CONTACT } from './src/contact.ts'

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
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' },
  ],
}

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
    const address = path === '/index.html' ? '' : path.slice(1).replace('.html', '')
    return [{ tag: 'link', attrs: { rel: 'canonical', href: `https://dailyspellslots.com/${address}` }, injectTo: 'head' }]
  },
}

// Set BASE_PATH=/repo-name/ when deploying to a project GitHub Pages site.
const base = process.env.BASE_PATH ?? '/'

export default defineConfig(({ command }) => ({
  base,
  define: { __PREVIEW__: PREVIEW || command === 'serve', __VERSION__: JSON.stringify(version()) },
  build: { rollupOptions: { input: ['index.html', 'privacy.html', '404.html'] } },
  plugins: [
    react(),
    contentPolicy,
    contactAddress,
    forSearch,
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Only for other sites and for wrong addresses, so no phone needs to keep them.
        globIgnores: ['link-picture.png', '404.html'],
        // Everything lives on-device, so the shell is all we need to cache.
        navigateFallback: `${base}index.html`,
      },
      manifest: {
        name: PREVIEW ? 'Spell Slots preview' : 'Spell Slots',
        short_name: PREVIEW ? 'Slots preview' : 'Spell Slots',
        description:
          'A daily planner with a limit. You get a few slots a day. Put one thing that matters in each.',
        theme_color: '#14111f',
        background_color: '#14111f',
        display: 'standalone',
        start_url: base,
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
  ],
  test: {
    globals: true,
    environment: 'node',
  },
}))
