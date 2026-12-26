import { CONTACT } from './contact'
import { PREVIEW } from './preview'

declare const __VERSION__: string

/** The preview shows it without an address too, so it can be tried. */
export const CAN_REPORT = CONTACT !== '' || PREVIEW

/** Mail apps cut off, or refuse to open, a link much longer than this. */
const LONGEST_LINK = 1800

/** What helps to find a problem. Never the save, or anything in it. */
export function reportDetails(error?: unknown): string {
  const installed = window.matchMedia('(display-mode: standalone)').matches
  return [
    `Version: ${__VERSION__}${PREVIEW ? ' (preview)' : ''}`,
    `Opened: ${installed ? 'from the home screen' : 'in a browser'}`,
    `Screen: ${window.innerWidth} by ${window.innerHeight}`,
    `Browser: ${navigator.userAgent}`,
    ...(error === undefined ? [] : [`Error: ${errorText(error)}`]),
  ].join('\n')
}

/** The error's name and message, then the first places in the code it came through. */
export function errorText(error: unknown): string {
  if (!(error instanceof Error)) return String(error).slice(0, 300)
  const places = (error.stack ?? '')
    .split('\n')
    .map((line) => line.trim())
    // Chrome writes "at name (place)", Safari and Firefox "name@place". The rest is the message again.
    .filter((line) => /^at |@/.test(line) && /:\d+:\d+/.test(line))
    .map((line) => line.replace(/https?:\/\/[^/\s]+/, ''))
    .slice(0, 4)
  return [`${error.name}: ${error.message}`.slice(0, 300), ...places].join('\n')
}

export const reportText = (said: string, details: string) => [said.trim(), details].filter(Boolean).join('\n\n')

/** Opens an email with the report written in it. Nothing goes until the person sends it. */
export function mailLink(to: string, said: string, details: string): string {
  const start = `mailto:${to}?subject=${encodeURIComponent('Spell Slots problem')}&body=`
  // By character and not by encoded length, so a letter is never cut in half.
  let body = [...reportText(said, details)]
  while (start.length + encodeURIComponent(body.join('')).length > LONGEST_LINK) body = body.slice(0, -20)
  return start + encodeURIComponent(body.join(''))
}
