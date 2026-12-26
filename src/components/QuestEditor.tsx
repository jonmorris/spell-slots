import { useState, type ReactNode } from 'react'
import type { QuestDraft } from '../game/quests'
import { newId } from '../game/state'
import type { Quest } from '../game/types'
import { CloseIcon } from '../ui/icons'
import { InlineAdd } from '../ui/InlineAdd'
import { Sheet } from '../ui/Sheet'

interface QuestEditorProps {
  title: string
  subtitle?: string
  /** A quest already begun, or a new draft. What is done in it is shown, and stays. */
  start: Quest | QuestDraft
  saveLabel: string
  onSave: (draft: QuestDraft) => void
  onClose: () => void
  /** A button next to Save. It gets what is on the screen, so nothing typed is lost. */
  beside?: { label: string; onPress: (draft: QuestDraft) => void }
  children?: ReactNode
}

type Group = QuestDraft['groups'][number]

/** Changes what a quest is called and what is in it. Nothing can be completed here. */
export function QuestEditor({ title, subtitle, start, saveLabel, onSave, onClose, beside, children }: QuestEditorProps) {
  const [name, setName] = useState(start.name)
  const [groups, setGroups] = useState<Group[]>(start.groups)
  const [missing, setMissing] = useState(false)
  const done = new Set((start.groups as Quest['groups']).flatMap((g) => g.tasks.filter((t) => t.doneOn).map((t) => t.id)))
  const change = (id: string, tasks: Group['tasks']) => setGroups((all) => all.map((g) => (g.id === id ? { ...g, tasks } : g)))

  const draft = { id: start.id, name, groups }
  const ready = name.trim() !== '' && groups.some((g) => g.tasks.length > 0)
  const save = () => {
    if (ready) onSave(draft)
    else setMissing(true)
  }

  return (
    <Sheet
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      footer={(
        <>
          {/* Always there, so what it says is read out when it arrives. */}
          <p className="section-note" role="status">{missing && !ready ? 'Give it a name and at least one task first.' : ''}</p>
          <div className="sheet-actions">
            {beside ? <button className="btn ghost" onClick={() => beside.onPress(draft)}>{beside.label}</button> : null}
            <button className="btn primary grow" onClick={save}>{saveLabel}</button>
          </div>
        </>
      )}
    >
      <div className="field">
        <label htmlFor="quest-name">Name</label>
        <input id="quest-name" type="text" autoComplete="off" value={name} placeholder="Renew my passport" onChange={(e) => setName(e.target.value)} />
      </div>
      {groups.map((g) => (
        <section className="quest-group" key={g.id} aria-label={g.name || 'Tasks'}>
          <div className="section-head">
            <h3 className="section-title">{g.name || 'Tasks'}</h3>
            {g.name && !g.tasks.some((t) => done.has(t.id)) ? (
              <button className="slot-drop" aria-label={`Remove ${g.name}`} onClick={() => setGroups(groups.filter((x) => x.id !== g.id))}>
                <CloseIcon />
              </button>
            ) : null}
          </div>
          {g.tasks.map((t) => (
            <div className="planned-row" key={t.id}>
              <span>{t.name}</span>
              {done.has(t.id) ? (
                <span className="section-note">Done</span>
              ) : (
                <button className="slot-drop" aria-label={`Remove ${g.name ? `${g.name}: ` : ''}${t.name}`} onClick={() => change(g.id, g.tasks.filter((x) => x.id !== t.id))}>
                  <CloseIcon />
                </button>
              )}
            </div>
          ))}
          <InlineAdd
            addOnLeave
            label={g.name ? `Add to ${g.name}` : 'Add a task'}
            onAdd={(task) => change(g.id, [...g.tasks, { id: newId(), name: task.trim() }])}
          />
        </section>
      ))}
      <section className="quest-group" aria-label="Another group">
        <InlineAdd
          addOnLeave
          label="Add a group, such as Kitchen"
          onAdd={(group) => setGroups((all) => [...all, { id: newId(), name: group.trim(), tasks: [] }])}
        />
      </section>
      {children}
    </Sheet>
  )
}
