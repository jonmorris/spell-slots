import { useState } from 'react'
import { targetLabel } from '../game/state'
import type { Spell } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { PickList } from './PickList'

interface SpellPickerProps {
  title: string
  subtitle?: string
  spells: Spell[]
  picked: string[]
  onPick: (id: string) => void
  onClose: () => void
  onCreate?: (name: string) => void
}

/** Chooses from saved spells, for anything that isn't preparing a day. */
export function SpellPicker({ title, subtitle, spells, picked, onPick, onClose, onCreate }: SpellPickerProps) {
  const { state } = useGame()
  const [adding, setAdding] = useState(false)
  return (
    <Sheet
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      footer={
        <div className="sheet-actions">
          {onCreate ? <button className="btn" onClick={() => setAdding(!adding)}>{adding ? 'Back to list' : 'New spell'}</button> : null}
          <button className="btn primary grow" onClick={onClose}>Done</button>
        </div>
      }
    >
      <PickList
        label={onCreate ? 'Name your new spell' : 'Find a spell'}
        groups={[
          {
            rows: spells.map((s) => ({
              id: s.id,
              name: s.name,
              note: targetLabel(state, s) ?? undefined,
              on: picked.includes(s.id),
              onPick: () => onPick(s.id),
            })),
          },
        ]}
        create={onCreate ? {
                open: adding,
                label: (name) => `Add “${name}”`,
                onCreate: (name) => {
                  onCreate(name)
                  setAdding(false)
                },
              } : undefined}
      />
    </Sheet>
  )
}
