import { useState } from 'react'
import { abilityOn } from '../game/abilities'
import { addDays, formatDay } from '../game/date'
import { goalReached } from '../game/longterm'
import { canSwap, freeSlots, getDay, isOpen, preparedLater, spellNote, targetLabel } from '../game/state'
import type { GameState, Spell } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { Keep } from '../ui/Still'
import { RepeatPicker } from './RepeatPicker'
import { ShareDays } from './ShareWin'
import { SwapChoice } from './SwapChoice'

interface SpellSheetProps {
  spell: Spell
  progress?: string
  /** Opened from the skill tree, where an archived spell goes back to being one to add. */
  onTree?: boolean
  /** Opened from Focus, the only place anything is finished. */
  onFocus?: boolean
  onEdit: () => void
  onClose: () => void
}

/** What you can do with a saved spell. Editing is one of the choices, not what a tap does. */
export function SpellSheet({ spell, progress, onTree, onFocus, onEdit, onClose }: SpellSheetProps) {
  const { state, dispatch } = useGame()
  const about = [spell.ward ? 'Ward' : null, progress, targetLabel(state, spell), spellNote(spell, state.today)].filter(Boolean).join(' · ')
  const usable = isOpen(spell)
  const tomorrow = addDays(state.today, 1)
  const later = preparedLater(state, spell.id)
  const todayFits = !getDay(state, state.today).rest && (freeSlots(state, state.today) > 0 || canSwap(state, state.today))

  return (
    <Sheet title={spell.name} subtitle={about || undefined} onClose={onClose}>
      {spell.notes ? <p className="block">{spell.notes}</p> : null}
      {usable ? (
        <>
          <PrepareOn spell={spell} date={state.today} label="today" primary={todayFits} />
          <PrepareOn spell={spell} date={tomorrow} label="tomorrow" primary={!todayFits} />
          <Keep>{later ? <PrepareOn spell={spell} date={later} label={formatDay(later, state.today)} /> : null}</Keep>
          <RepeatPicker spell={spell} />
        </>
      ) : (
        <p className="section-note block">
          {spell.learned ? 'This is a cantrip now, so it needs no slot.' : spell.archived ? 'This is archived. Restore it to use it again.' : 'This is finished.'}
        </p>
      )}
      {usable && onFocus ? <MarkFinished spell={spell} onDone={onClose} /> : null}
      {usable && !onFocus && canFinish(state, spell) ? (
        <p className="section-note block">You’ve reached the total. To finish it, prepare it for today, then tap its ⋯ on Focus and choose Mark finished.</p>
      ) : null}
      <button className="btn ghost wide gap-top" onClick={onEdit}>
        {spell.ward ? 'Edit ward' : 'Edit spell'}
      </button>
      <ShareDays id={spell.id} name={spell.name} />
      {/* Casting never puts a spell away, so finishing with one for good is a choice of its own. */}
      {spell.learned ? null : (
        <button
          className="btn ghost wide gap-top"
          onClick={() => {
            dispatch({ type: 'updateSpell', id: spell.id, patch: { archived: !spell.archived } })
            onClose()
          }}
        >
          {spell.archived ? 'Restore' : onTree ? 'Take out of Spellbook' : 'Archive'}
        </button>
      )}
      {onTree && !spell.learned ? <p className="section-note block">If you add it again, your progress will still be there.</p> : null}
    </Sheet>
  )
}

const canFinish = (state: GameState, spell: Spell) => abilityOn(state, 'goals') && !spell.goal?.finishedOn && goalReached(state, spell)

/** Focus asks when a session reaches the total. This is for finishing it any time after. */
export function MarkFinished({ spell, onDone }: { spell: Spell; onDone: () => void }) {
  const { state, dispatch } = useGame()
  if (!canFinish(state, spell)) return null
  return (
    <button
      className="btn wide gap-top"
      onClick={() => {
        dispatch({ type: 'finishGoal', spellId: spell.id })
        onDone()
      }}
    >
      Mark finished
    </button>
  )
}

function PrepareOn({ spell, date, label, primary }: { spell: Spell; date: string; label: string; primary?: boolean }) {
  const { state, dispatch } = useGame()
  const [swapping, setSwapping] = useState(false)
  const day = getDay(state, date)
  const item = day.items.find((i) => i.spellId === spell.id)

  if (item)
    return (
      <div className="planned-row prepared-on">
        <span>{item.done ? `${item.ward ? 'Held' : 'Cast'} ${label}` : `Prepared for ${label}`}</span>
        {item.done ? null : (
          <button className="btn ghost small" onClick={() => dispatch({ type: 'unprepare', date, itemId: item.id })}>
            Put back
          </button>
        )}
      </div>
    )

  if (day.cantrips.some((c) => c.cantripId === spell.id || c.cantripId === spell.catalogId))
    return <p className="section-note block">Already one of your cantrips for {label}.</p>

  if (freeSlots(state, date) > 0)
    return (
      <button className={`btn wide gap-top${primary ? ' primary' : ''}`} onClick={() => dispatch({ type: 'prepare', date, spellId: spell.id })}>
        Prepare for {label}
      </button>
    )

  const swappable = canSwap(state, date)
  return (
    <div className="gap-top">
      <button className={`btn wide${primary ? ' primary' : ''}`} disabled={!swappable} aria-expanded={swapping} onClick={() => setSwapping(!swapping)}>
        {swappable ? `Swap in for ${label}` : `No slots left ${label}`}
      </button>
      {swapping ? (
        <SwapChoice
          date={date}
          label={label}
          onPick={(itemId) => {
            dispatch({ type: 'swap', date, itemId, spellId: spell.id })
            setSwapping(false)
          }}
        />
      ) : null}
    </div>
  )
}
