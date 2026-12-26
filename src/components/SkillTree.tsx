import { useState, type CSSProperties } from 'react'
import { abilityOn } from '../game/abilities'
import { starterMastery } from '../game/longterm'
import { canOpen, skillPoints } from '../game/books'
import type { PointBook } from '../game/catalog'
import { canSayReady } from '../game/tiers'
import { skillTree, type BookNode, type SpellNode } from '../game/tree'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { BookIcon, LockIcon, OpenBookIcon, PlusIcon } from '../ui/icons'
import { MasteredCount } from './Collections'
import { SHIELD } from './Orb'

type Picked = { kind: 'spell' | 'book'; id: string }

/** The starter spells, what each one leads to, and the books that add more. One branch at a time. */
export function SkillTree({ onOpen }: { onOpen: (spellId: string) => void }) {
  const { state } = useGame()
  const [branchId, setBranch] = useState<string | null>(null)
  const [picked, setPicked] = useState<Picked | null>(null)
  const branches = skillTree(state)
  const branch = branches.find((b) => b.book.id === branchId) ?? branches[0]
  const nodes = [...branch.chains.flat(), ...branch.books.flatMap((b) => b.chains.flat())]
  const spell = picked?.kind === 'spell' ? nodes.find((n) => n.entry.id === picked.id) : undefined
  const book = picked?.kind === 'book' ? branch.books.find((b) => b.book.id === picked.id) : undefined
  const mine = (catalogId: string) => state.spells.find((s) => s.catalogId === catalogId && !s.archived)

  const pick = (id: string) => {
    const own = mine(id)
    if (own) onOpen(own.id)
    else setPicked({ kind: 'spell', id })
  }
  const spellNode = (n: SpellNode) => <SpellButton key={n.entry.id} node={n} name={mine(n.entry.id)?.name ?? n.entry.name} ward={branch.book.ward} onPick={() => pick(n.entry.id)} />

  return (
    <>
      <div
        className="branches"
        role="group"
        aria-label="Branches"
        // Three rows of three.
        style={{ '--columns': Math.ceil(branches.length / 3) } as CSSProperties}
      >
        {branches.map((b) => (
          <button key={b.book.id} aria-pressed={b === branch} onClick={() => setBranch(b.book.id)}>
            {b.book.name}
          </button>
        ))}
      </div>
      {abilityOn(state, 'campaigns') ? <MasteredCount {...starterMastery(state, branch.book.id)} /> : null}
      <div className="tree-tiers" aria-hidden="true">
        <span>Tier 1</span>
        <span>Tier 2</span>
        <span>Tier 3</span>
      </div>
      <ul className="tree" aria-label={branch.book.name}>
        {branch.chains.map((chain) => (
          <li className="tree-row" key={chain[0].entry.id}>{chain.map(spellNode)}</li>
        ))}
        {branch.books.map((b) => (
          <li className="tree-row" key={b.book.id}>
            <BookButton node={b} onPick={() => setPicked({ kind: 'book', id: b.book.id })} />
            <div className={`tree-fork${b.book.tier === 3 ? ' is-last' : ''}`}>
              {b.chains.map((chain) => (
                <div className="tree-chain" key={chain[0].entry.id}>{chain.map(spellNode)}</div>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {spell ? (
        <NodeSheet
          node={spell}
          branch={branch.book.name}
          from={branch.books.find((b) => b.chains.flat().includes(spell))?.book}
          onPick={pick}
          onBook={(id) => setPicked({ kind: 'book', id })}
          onClose={() => setPicked(null)}
        />
      ) : null}
      {book ? <BookSheet node={book} branch={branch.book.name} onClose={() => setPicked(null)} /> : null}
    </>
  )
}

function SpellButton({ node, name, ward, onPick }: { node: SpellNode; name: string; ward?: boolean; onPick: () => void }) {
  const { state } = useGame()
  const { status, needs, tier } = node
  const part = needs !== null && needs.done > 0
  const note = status === 'open' ? (state.earned.some((e) => e.catalogId === node.entry.id && !e.said) ? 'Earned, add it' : 'Add') : needs && !part ? `${needs.times} days of tier ${tier - 1}` : null
  const said = status === 'added' ? 'in your Spellbook' : status === 'open' ? 'open to add' : part ? `${needs.done} of ${needs.times} days` : 'locked'
  return (
    <button className={`node is-${part ? 'part' : status}${ward ? ' is-ward' : ''}`} onClick={onPick}>
      <span className="node-orb" aria-hidden="true">
        {ward ? <Shield part={part ? needs.done / needs.times : 0} /> : part ? <Ring part={needs.done / needs.times} /> : null}
        {status === 'added' ? <OpenBookIcon /> : status === 'open' ? <PlusIcon /> : part ? `${needs.done}/${needs.times}` : <LockIcon />}
      </span>
      <span className="node-name">{name}</span>
      {note ? <span className="node-note">{note}</span> : null}
      <span className="sr-only">{`, tier ${tier}, ${said}`}</span>
    </button>
  )
}

function Ring({ part }: { part: number }) {
  return (
    <svg className="node-ring" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="22.5" pathLength="100" strokeDasharray={`${Math.min(1, part) * 100} 100`} />
    </svg>
  )
}

/** A ward's outline on the tree, filling along its edge as the days add up. */
function Shield({ part }: { part: number }) {
  return (
    <svg className="node-shield" viewBox="0 0 34 34" aria-hidden="true">
      <path d={SHIELD} />
      {part > 0 ? <path className="node-days" d={SHIELD} pathLength="100" strokeDasharray={`${Math.min(1, part) * 100} 100`} /> : null}
    </svg>
  )
}

const count = (n: number) => `${n} point${n === 1 ? '' : 's'}`
const cost = (book: PointBook, level: number) => `${count(book.points)}${level < book.level ? ` · Level ${book.level}` : ''}`

function BookButton({ node, onPick }: { node: BookNode; onPick: () => void }) {
  const { state } = useGame()
  const note = node.open ? null : cost(node.book, state.level)
  return (
    <button className={`node is-book${node.open ? ' is-yours' : ''}`} onClick={onPick}>
      <span className="node-orb"><BookIcon /></span>
      <span className="node-name">{node.book.name}</span>
      {note ? <span className="node-note">{note}</span> : null}
      <span className="sr-only">{note ? ', book' : ', book, yours'}</span>
    </button>
  )
}

interface NodeSheetProps {
  node: SpellNode
  branch: string
  /** The book it comes from, if it takes one. */
  from?: PointBook
  onPick: (catalogId: string) => void
  onBook: (bookId: string) => void
  onClose: () => void
}

/** What a spell is, and either adds it or says what opens it. */
function NodeSheet({ node, branch, from, onPick, onBook, onClose }: NodeSheetProps) {
  const { state, dispatch } = useGame()
  const { entry, needs, status, tier } = node
  const below = needs && state.spells.some((s) => s.catalogId === needs.spell && !s.archived)
  return (
    <Sheet title={entry.name} subtitle={`${from?.name ?? branch} · Tier ${tier}`} onClose={onClose}>
      {status === 'open' ? (
        <>
          {entry.finish ? <p className="block">Done when: {entry.finish}</p> : null}
          <button
            className="btn primary wide gap-top"
            onClick={() => {
              dispatch({ type: 'addFromBook', catalogId: entry.id })
              onClose()
            }}
          >
            Add to Spellbook
          </button>
        </>
      ) : needs && canSayReady(state, entry.id) ? (
        <>
          {needs.done > 0 ? (
            <div className="tree-bar" aria-hidden="true"><i style={{ width: `${(needs.done / needs.times) * 100}%` }} /></div>
          ) : null}
          <p>{needs.done > 0 ? `${needs.done} of ${needs.times} days of ${needs.name}` : `Opens after ${needs.times} days of ${needs.name}`}</p>
          <p className="section-note">The days don’t have to be in a row, and you keep both.</p>
          <button
            className="btn primary wide gap-top"
            onClick={() => {
              onClose()
              onPick(needs.spell)
            }}
          >
            {below ? `Prepare ${needs.name}` : `See ${needs.name}`}
          </button>
          <button
            className="btn wide gap-top"
            onClick={() => {
              dispatch({ type: 'sayReady', catalogId: entry.id })
              onClose()
            }}
          >
            I can already do this
          </button>
          <p className="section-note gap-top">Adds it to your Spellbook now. Its XP grows as you practice.</p>
        </>
      ) : from ? (
        <>
          <p className="block">Comes with the book {from.name}.</p>
          <button className="btn primary wide gap-top" onClick={() => onBook(from.id)}>See the book</button>
        </>
      ) : null}
    </Sheet>
  )
}

/** What is inside a book, before and after opening it. */
function BookSheet({ node, branch, onClose }: { node: BookNode; branch: string; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const { book, open } = node
  const points = skillPoints(state)
  const why = state.level < book.level ? `Opens at level ${book.level}` : points < book.points ? 'You get a point at your next level' : null
  return (
    <Sheet title={book.name} subtitle={`${branch} · ${open ? 'Yours' : cost(book, state.level)}`} onClose={onClose}>
      {open && abilityOn(state, 'campaigns') ? <MasteredCount {...starterMastery(state, book.id)} /> : null}
      <ul className="tree-list">
        {node.chains.flat().map((n) => <li key={n.entry.id}>{n.entry.name}</li>)}
      </ul>
      {open ? null : (
        <>
          <p className="section-note">You have {count(points)}. Each level you gain gives one more.</p>
          <button
            className="btn primary wide gap-top"
            disabled={!canOpen(state, book)}
            onClick={() => {
              dispatch({ type: 'openBook', bookId: book.id })
              onClose()
            }}
          >
            {why ?? `Open for ${count(book.points)}`}
          </button>
        </>
      )}
    </Sheet>
  )
}
