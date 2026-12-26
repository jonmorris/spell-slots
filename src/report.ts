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
  const link = (words: string) =>
    `mailto:${to}?subject=${encodeURIComponent('Spell Slots problem')}&body=${encodeURIComponent(reportText(words, details))}`
  if (link(said).length <= LONGEST_LINK) return link(said)
  // Only the person's words are shortened, and the email says so. By character, so none is cut in half.
  const cut = ' [shortened, please add the rest here]'
  let words = [...said.trim()]
  while (words.length > 0 && link(words.join('') + cut).length > LONGEST_LINK) words = words.slice(0, -10)
  return link(words.join('') + cut)
}
