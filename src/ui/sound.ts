import type { Moment } from '../game/moments'

/** One plucked note: when it starts, its pitch in Hz, how long it rings in seconds, and how loud. */
type Note = [at: number, pitch: number, rings: number, loudness: number]

/** Phone speakers lose most of what is below 300 Hz, so even the low ones stay above it. */
const SOUNDS: Record<Moment, Note[]> = {
  cantrip: [[0, 784, 0.16, 0.09]],
  cast: [[0, 587, 0.34, 0.2], [0.07, 880, 0.38, 0.17]],
  ward: [[0, 440, 0.34, 0.2], [0.08, 330, 0.42, 0.24]],
  dayDone: [[0, 587, 0.34, 0.2], [0.07, 880, 0.38, 0.17], [0.19, 1175, 0.6, 0.15]],
  levelUp: [
    [0, 440, 0.5, 0.15], [0.08, 587, 0.5, 0.15], [0.16, 740, 0.5, 0.15], [0.24, 880, 0.6, 0.15],
    [0.34, 1175, 1.3, 0.16], [0.34, 740, 1.3, 0.1], [0.34, 587, 1.3, 0.1],
  ],
}

/** Later than this and a sound no longer belongs to the tap it answers. */
const LATE = 500

let context: AudioContext | null = null
let resting = 0

export const canPlaySound = (): boolean => typeof AudioContext === 'function'

/** Wakes the audio for a few seconds. Left running, it would use battery for nothing. */
function wake(): Promise<AudioContext> {
  if (!context) {
    // Makes an iPhone mix with music that is playing and follow its silent switch.
    const { audioSession } = navigator as { audioSession?: { type: string } }
    if (audioSession) audioSession.type = 'ambient'
    context = new AudioContext()
  }
  const audio = context
  window.clearTimeout(resting)
  resting = window.setTimeout(() => void audio.suspend(), 3000)
  return audio.resume().then(() => audio)
}

function pluck(audio: AudioContext, start: number, [at, pitch, rings, loudness]: Note): void {
  const from = start + at
  // A rounded wave with a fainter octave above it that fades sooner, as on a harp string.
  for (const [wave, times, share, fade] of [['triangle', 1, 1, 1], ['sine', 2, 0.35, 0.5]] as const) {
    const string = new OscillatorNode(audio, { type: wave, frequency: pitch * times })
    const volume = new GainNode(audio, { gain: 0 })
    volume.gain.setValueAtTime(0, from)
    volume.gain.linearRampToValueAtTime(loudness * share, from + 0.006)
    volume.gain.exponentialRampToValueAtTime(0.0001, from + rings * fade)
    string.connect(volume).connect(audio.destination)
    string.start(from)
    string.stop(from + rings * fade)
  }
}

/** Browsers only allow sound from a tap, so the first tap readies it for anything that follows. */
export function readySound(): void {
  if (canPlaySound()) wake().catch(() => {})
}

/** Only ever an extra: everything it marks also shows on the screen. */
export function playFor(moment: Moment): void {
  if (!canPlaySound()) return
  const asked = performance.now()
  wake()
    .then((audio) => {
      if (performance.now() - asked > LATE) return
      for (const note of SOUNDS[moment]) pluck(audio, audio.currentTime + 0.01, note)
    })
    // With no sound to be had, the screen has already said it.
    .catch(() => {})
}
