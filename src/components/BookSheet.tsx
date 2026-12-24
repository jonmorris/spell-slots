import { SPELL_BOOKS } from '../game/books'
import { TIER_INFO } from '../game/rules'
import { hasSpell } from '../game/state'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'

export function BookSheet({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame()

  return (
    <Sheet
      title="Spell books"
      subtitle="Ready-made sets. Adding one fills your spellbook, not your day."
      onClose={onClose}
    >
      {SPELL_BOOKS.map((book) => {
        const owned = book.spells.every((s) => hasSpell(state, s))
        return (
          <details className="book" key={book.id}>
            <summary className="choice">
              <span className="choice-icon" aria-hidden="true">
                {book.icon}
              </span>
              <span className="choice-body">
                <b>{book.title}</b>
                <span>{book.pitch}</span>
              </span>
            </summary>
            <ul className="creation-spells book-spells">
              {book.spells.map((s) => (
                <li key={s.name}>
                  <b>{s.name}</b>
                  <span>
                    {TIER_INFO[s.tier].short} · {s.notes}
                  </span>
                </li>
              ))}
            </ul>
            <button
              className="btn primary wide"
              disabled={owned}
              onClick={() => dispatch({ type: 'addBook', bookId: book.id })}
            >
              {owned ? 'In your spellbook' : `Add ${book.title}`}
            </button>
          </details>
        )
      })}
    </Sheet>
  )
}
