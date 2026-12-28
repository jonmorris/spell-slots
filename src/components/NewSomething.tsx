import { abilityOn } from '../game/abilities'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { ChevronRightIcon } from '../ui/icons'

export type Something = 'spell' | 'ward' | 'cantrip' | 'combination' | 'collection'

/** Chooses what kind of thing to write, saying how each one works. */
export function NewSomething({ onPick, onClose }: { onPick: (kind: Something) => void; onClose: () => void }) {
  const { state } = useGame()
  const kinds: [Something, string, string][] = [
    ['spell', 'Spell', 'Something to do. It uses a slot.'],
    ['ward', 'Ward', 'Something to hold off from all day. It uses a slot too.'],
    ['cantrip', 'Cantrip', 'Something small for any day, no slot needed.'],
  ]
  if (abilityOn(state, 'combinations')) kinds.push(['combination', 'Combination', 'It prepares several spells at once.'])
  if (abilityOn(state, 'books')) kinds.push(['collection', 'Collection', 'Your own group of spells and cantrips, such as Music.'])
  return (
    <Sheet title="Write something new" onClose={onClose}>
      {kinds.map(([kind, name, about]) => (
        <div className="book-row" key={kind}>
          <button className="book-open with-chevron" aria-haspopup="dialog" onClick={() => onPick(kind)}>
            <span>
              <span className="pick-name">{name}</span>
              <span className="section-note">{about}</span>
            </span>
            <ChevronRightIcon />
          </button>
        </div>
      ))}
    </Sheet>
  )
}
