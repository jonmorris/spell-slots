declare const __PREVIEW__: boolean

/**
 * True on the preview and while developing, never on the real site. Decided when the app is
 * built (vite.config.ts), so what only the preview has isn't in the real site's files at all.
 */
export const PREVIEW = __PREVIEW__
