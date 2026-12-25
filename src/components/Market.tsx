import { canBuy, goldBalance, isBought, MARKET } from '../game/market'
import { useGame } from '../store'
import { ShelfBook } from './ShelfBook'

/** Books still to buy. Opening one shows what is inside before paying. */
export function Market() {
  const { state, dispatch } = useGame()
  const books = MARKET.filter((b) => !isBought(state, b.id))
  const gold = Math.max(0, goldBalance(state))
  if (books.length === 0) return null
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Books to buy</h2>
        <span className="gold">{gold} gold</span>
      </div>
      <p className="section-note">Each spell you cast gives 1 gold.</p>
      {books.map((book) => {
        const short = book.price - gold
        const why = state.level < book.level ? `Opens at level ${book.level}` : short > 0 ? `${short} more gold to go` : null
        return (
          <ShelfBook key={book.id} shelf="library" title={book.name} note={`${book.price} gold${state.level < book.level ? ` · Level ${book.level}` : ''}`}>
            {book.spells.map((entry) => (
              <div className="entry" key={entry.id}>
                <span className="book-body">
                  <span className="pick-name">{entry.name}</span>
                  <span className="section-note">Tier {book.tier}</span>
                </span>
              </div>
            ))}
            <div className="buy">
              <button className="btn primary wide" disabled={!canBuy(state, book)} onClick={() => dispatch({ type: 'buyBook', bookId: book.id })}>
                {why ?? `Buy for ${book.price} gold`}
              </button>
            </div>
          </ShelfBook>
        )
      })}
    </section>
  )
}
