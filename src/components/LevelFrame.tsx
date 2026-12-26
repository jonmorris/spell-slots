import type { FrameId } from '../game/types'
import { AstrolabeBadge, AstrolabeFrame } from './frames/AstrolabeFrame'
import { BookBadge, BookFrame } from './frames/BookFrame'
import { MetalBadge, MetalFrame } from './frames/MetalFrame'

const FRAMES = {
  metal: { name: 'Metal', Frame: MetalFrame, Badge: MetalBadge },
  book: { name: 'Book cover', Frame: BookFrame, Badge: BookBadge },
  astrolabe: { name: 'Astrolabe', Frame: AstrolabeFrame, Badge: AstrolabeBadge },
}
const IDS = Object.keys(FRAMES) as FrameId[]

/** A backup could name a frame this version doesn't have. */
export const knownFrame = (id: string): FrameId => IDS.find((known) => known === id) ?? 'metal'

/** Grows with every level, most of all at a new rank. It is decoration: the card says the level in words. */
export function LevelFrame({ frame, level }: { frame: FrameId; level: number }) {
  const { Frame } = FRAMES[frame]
  return (
    <div className="level-frame" aria-hidden="true">
      <Frame level={level} />
    </div>
  )
}

/**
 * The crest at the top of every screen, drawn around the middle of the number. Its
 * whole shape changes with the rank, and each level in between adds a part.
 */
export function BadgeFrame({ frame, level }: { frame: FrameId; level: number }) {
  const { Badge } = FRAMES[frame]
  return (
    <svg className="badge-frame" viewBox="-28 -28 56 56" aria-hidden="true">
      <Badge level={level} />
    </svg>
  )
}

export function FramePicker({ frame, onPick }: { frame: FrameId; onPick: (id: FrameId) => void }) {
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Frame</h2>
      </div>
      <div className="segments" role="group" aria-label="Frame">
        {IDS.map((id) => (
          <button key={id} aria-pressed={frame === id} onClick={() => onPick(id)}>{FRAMES[id].name}</button>
        ))}
      </div>
    </section>
  )
}
