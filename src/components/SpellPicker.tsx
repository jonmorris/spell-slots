import { useState } from 'react'
import { targetLabel } from '../game/state'
import type { Spell } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { PickList, unsaved } from './PickList'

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
  const [text, setText] = useState('')
  const groups = [
    {
      rows: spells.map((s) => ({
        id: s.id,
        name: s.name,
        note: targetLabel(state, s) ?? undefined,
        on: picked.includes(s.id),
        onPick: () => onPick(s.id),
      })),
    },
  ]

  const create = (name: string) => {
    onCreate?.(name)
    setAdding(false)
  }

  const done = () => {
    const name = adding ? unsaved(text, groups) : null
    if (name) create(name)
    onClose()
  }

  return (
    <Sheet
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      footer={
        <div className="sheet-actions">
          {onCreate ? <button className="btn" onClick={() => setAdding(!adding)}>{adding ? 'Back to list' : 'New spell'}</button> : null}
          <button className="btn primary grow" onClick={done}>Done</button>
        </div>
      }
    >
      <PickList
        label={onCreate ? 'Name your new spell' : 'Find a spell'}
        groups={groups}
        create={onCreate ? { open: adding, text, onText: setText, label: (name) => `Add “${name}”`, onCreate: create } : undefined}
      />
    </Sheet>
  )
}
