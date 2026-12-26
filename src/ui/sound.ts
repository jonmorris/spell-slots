import type { Moment } from '../game/moments'

/** What a tone is made of: [times the pitch, share of the loudness, share of the ringing]. */
const VOICES = {
  bell: [[0.5, 0.22, 1.1], [1, 1, 1], [2, 0.4, 0.7], [2.76, 0.28, 0.5], [5.4, 0.1, 0.22]],
  glass: [[1, 1, 1], [1.003, 0.5, 1], [2.32, 0.16, 0.5], [4.25, 0.07, 0.25]],
  warm: [[0.997, 0.5, 1], [1.003, 0.5, 1], [2, 0.32, 0.8], [3, 0.16, 0.6], [4, 0.06, 0.5]],
  drop: [[1, 1, 1]],
} as const

/** One part of a sound. Times are in seconds and pitches in Hz. */
interface Layer {
  /** `air` is a rush of noise around a pitch. The rest are tones. */
  voice: keyof typeof VOICES | 'air'
  pitch: number
  rings: number
  loudness: number
  at?: number
  /** How long it takes to reach full loudness. */
  swell?: number
  /** The pitch it slides to. */
  to?: number
  /** How closely air keeps to its pitch. */
  narrow?: number
}

interface Sound {
  loudness: number
  /** How much it echoes. */
  room: number
  layers: Layer[]
}

type Extra = Partial<Pick<Layer, 'swell' | 'to' | 'narrow'>>
const layer = (voice: Layer['voice'], at: number, pitch: number, rings: number, loudness: number, extra?: Extra): Layer =>
  ({ voice, at, pitch, rings, loudness, ...extra })

const [D3, D4, A4, D5, A5, D6, E6, FS6, A6, D7] = [147, 294, 440, 587, 880, 1175, 1319, 1480, 1760, 2349]

/** The owner's pick for each moment. All are in D, so any that overlap fit together. */
const SOUNDS: Record<Moment | 'charge', Sound> = {
  // "Glint": light catching on glass.
  cantrip: { loudness: 1, room: 0.3, layers: [layer('glass', 0, FS6, 0.2, 0.1), layer('glass', 0.03, D7, 0.15, 0.04)] },
  // "Gather": air being drawn in while a spell is held.
  charge: { loudness: 1, room: 0.15, layers: [layer('air', 0, 350, 0.47, 0.55, { to: 2600, swell: 0.4, narrow: 1.8 })] },
  // "Orb": a glass orb filling up.
  cast: {
    loudness: 0.85,
    room: 0.45,
    layers: [
      layer('glass', 0, A5, 0.75, 0.18, { swell: 0.03 }),
      layer('glass', 0.05, D6, 0.65, 0.1, { swell: 0.05 }),
      layer('drop', 0, D4, 0.25, 0.16, { to: D5 }),
    ],
  },
  // "Dome": a barrier closing, then holding.
  ward: {
    loudness: 1.45,
    room: 0.45,
    layers: [
      layer('warm', 0, A4, 0.9, 0.16, { swell: 0.12 }),
      layer('warm', 0.06, D4, 1, 0.18, { swell: 0.14 }),
      layer('air', 0, 2400, 0.3, 0.14, { to: 500, swell: 0.1 }),
      layer('glass', 0.2, D5, 0.7, 0.07, { swell: 0.03 }),
    ],
  },
  // "Last light": one evening bell, with sparks drifting off it.
  dayDone: {
    loudness: 0.82,
    room: 0.5,
    layers: [
      layer('bell', 0, D5, 1.6, 0.22),
      layer('bell', 0.01, A5, 1.2, 0.07),
      layer('glass', 0.3, FS6, 0.6, 0.05),
      layer('glass', 0.46, E6, 0.6, 0.04),
      layer('glass', 0.66, D6, 0.9, 0.05),
    ],
  },
  // "Surge": power building, then breaking open.
  levelUp: {
    loudness: 0.64,
    room: 0.5,
    layers: [
      layer('air', 0, 300, 0.72, 0.6, { to: 4500, swell: 0.62 }),
      layer('warm', 0, D3, 0.72, 0.22, { to: D4, swell: 0.62 }),
      layer('drop', 0.7, 380, 0.5, 0.5, { to: 110 }),
      ...[D4, A4, D5, A5].map((pitch) => layer('warm', 0.7, pitch, 1.8, 0.14, { swell: 0.01 })),
      layer('bell', 0.7, D6, 1.8, 0.12),
      layer('glass', 0.95, FS6, 0.9, 0.045),
      layer('glass', 1.1, A6, 0.9, 0.035),
      layer('glass', 1.28, D7, 1, 0.03),
    ],
  },
}

/** Later than this and a sound no longer belongs to what it answers, in milliseconds. */
const LATE = 500
/** Long enough for the longest sound and its echo, in milliseconds. */
const REST_AFTER = 6000

interface Studio {
  audio: AudioContext
  noise: AudioBuffer
  /** What goes in here comes out as an echo in a small stone room. */
  echo: AudioNode
}

let studio: Studio | null = null
let resting = 0

export const canPlaySound = (): boolean => typeof AudioContext === 'function'

function hiss(audio: AudioContext, seconds: number, fade: (through: number) => number): AudioBuffer {
  const buffer = audio.createBuffer(2, audio.sampleRate * seconds, audio.sampleRate)
  for (let side = 0; side < 2; side++) {
    const samples = buffer.getChannelData(side)
    for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * fade(i / samples.length)
  }
  return buffer
}

function build(): Studio {
  // Makes an iPhone mix with music that is playing and follow its silent switch.
  const { audioSession } = navigator as { audioSession?: { type: string } }
  if (audioSession) audioSession.type = 'ambient'
  const audio = new AudioContext()
  const echo = new BiquadFilterNode(audio, { type: 'lowpass', frequency: 4200 })
  echo.connect(new ConvolverNode(audio, { buffer: hiss(audio, 1.3, (through) => (1 - through) ** 3.2) })).connect(audio.destination)
  return { audio, noise: hiss(audio, 1, () => 1), echo }
}

/** Wakes the audio for a few seconds. Left running, it would use battery for nothing. */
function wake(): Promise<Studio> {
  studio ??= build()
  const awake = studio
  window.clearTimeout(resting)
  resting = window.setTimeout(() => void awake.audio.suspend(), REST_AFTER)
  return awake.audio.resume().then(() => awake)
}

/** Plays a sound now, and gives back what its loudness goes through. */
function perform({ audio, noise, echo }: Studio, { loudness, room, layers }: Sound): GainNode {
  const out = new GainNode(audio, { gain: loudness })
  out.connect(audio.destination)
  out.connect(new GainNode(audio, { gain: room })).connect(echo)

  for (const { voice, at = 0, pitch, to, rings, loudness, swell = 0.004, narrow = 1.2 } of layers) {
    const start = audio.currentTime + 0.01 + at
    const shaped = (level: number, end: number) => {
      const volume = new GainNode(audio, { gain: 0 })
      volume.gain.setValueAtTime(0, start)
      volume.gain.linearRampToValueAtTime(level, start + swell)
      volume.gain.exponentialRampToValueAtTime(0.0001, end)
      volume.connect(out)
      return volume
    }
    if (voice === 'air') {
      const air = new AudioBufferSourceNode(audio, { buffer: noise })
      const band = new BiquadFilterNode(audio, { type: 'bandpass', Q: narrow, frequency: pitch })
      band.frequency.setValueAtTime(pitch, start)
      band.frequency.exponentialRampToValueAtTime(to ?? pitch, start + rings)
      air.connect(band).connect(shaped(loudness, start + rings))
      air.start(start)
      air.stop(start + rings)
      continue
    }
    for (const [times, share, ring] of VOICES[voice]) {
      const end = start + Math.max(rings * ring, swell + 0.02)
      const tone = new OscillatorNode(audio, { frequency: pitch * times })
      if (to) {
        tone.frequency.setValueAtTime(pitch * times, start)
        tone.frequency.exponentialRampToValueAtTime(to * times, start + (voice === 'drop' ? rings / 2 : rings))
      }
      tone.connect(shaped(loudness * share, end))
      tone.start(start)
      tone.stop(end)
    }
  }
  return out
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
    .then((awake) => {
      if (performance.now() - asked < LATE) perform(awake, SOUNDS[moment])
    })
    // With no sound to be had, the screen has already said it.
    .catch(() => {})
}

/** The breath before a cast. Call what it gives back when the hold ends, cast or not. */
export function playCharge(): () => void {
  if (!canPlaySound()) return () => {}
  let over = false
  let out: GainNode | null = null
  wake()
    .then((awake) => {
      if (!over) out = perform(awake, SOUNDS.charge)
    })
    .catch(() => {})
  return () => {
    over = true
    // Fades rather than stops, since a sound cut dead clicks.
    out?.gain.setTargetAtTime(0, out.context.currentTime, 0.02)
  }
}
