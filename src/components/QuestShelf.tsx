import { useState } from 'react'
import { formatDay } from '../game/date'
import { openQuests, tasksOf } from '../game/quests'
import type { Quest } from '../game/types'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { NewQuest } from './NewQuest'
import { QuestEditor } from './QuestEditor'
import { ReadyCampaigns } from './ReadyCampaigns'
import { tally, TaskList } from './Quests'

/** Where quests are started, changed and kept. Their tasks are only completed on today. */
export function QuestShelf() {
  const { state } = useGame()
  const [starting, setStarting] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const open = openQuests(state)
  const aside = state.quests.filter((q) => q.aside && !q.doneOn)
  const finished = state.quests.filter((q) => q.doneOn).sort((a, b) => b.doneOn!.localeCompare(a.doneOn!))
  const opened = state.quests.find((q) => q.id === openId)

  const changeable = (q: Quest) => !q.doneOn || q.doneOn === state.today

  const editable = (q: Quest) => (
    <div className="book-row" key={q.id}>
      <div className="book-open">
        <span className="pick-name">{q.name}</span>
        <span className="section-note">{tally(tasksOf(q))}</span>
      </div>
      <button className="btn small" aria-label={`Edit ${q.name}`} onClick={() => setOpenId(q.id)}>
        Edit
      </button>
    </div>
  )

  return (
    <>
      <p className="day-sub">For something you do once that takes a few tasks. Tick them off on Focus, no slot needed.</p>
      <button className="btn wide gap-top" onClick={() => setStarting(true)}>
        New quest
      </button>
      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Open quests</h2>
        </div>
        {open.length === 0 ? <p className="empty-note">The quest board is clear. Start one when something comes up.</p> : open.map(editable)}
      </section>
      {aside.length > 0 ? (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Set aside</h2>
          </div>
          {aside.map(editable)}
        </section>
      ) : null}
      {finished.length > 0 ? (
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Finished</h2>
          </div>
          {finished.map((q) => (
            <div className="book-row" key={q.id}>
              <button className="book-open" onClick={() => setOpenId(q.id)}>
                <span className="pick-name">{q.name}</span>
                <span className="section-note">{formatDay(q.doneOn!, state.today)}</span>
              </button>
            </div>
          ))}
        </section>
      ) : null}
      <ReadyCampaigns />
      {starting ? <NewQuest onClose={() => setStarting(false)} /> : null}
      {/* One finished today can still change, in case a task was forgotten. */}
      {opened && changeable(opened) ? <EditQuest quest={opened} onClose={() => setOpenId(null)} /> : null}
      {opened?.doneOn && !changeable(opened) ? (
        <Sheet title={opened.name} subtitle={`Finished ${formatDay(opened.doneOn, state.today).replace('Yesterday', 'yesterday')}`} onClose={() => setOpenId(null)}>
          <TaskList quest={opened} />
          <DeleteQuest quest={opened} onDelete={() => setOpenId(null)} />
        </Sheet>
      ) : null}
    </>
  )
}

function EditQuest({ quest, onClose }: { quest: Quest; onClose: () => void }) {
  const { dispatch } = useGame()
  return (
    <QuestEditor
      title="Edit quest"
      start={quest}
      saveLabel="Save"
      onSave={(draft) => {
        dispatch({ type: 'saveQuest', quest: draft })
        onClose()
      }}
      onClose={onClose}
      beside={quest.doneOn ? undefined : {
        label: quest.aside ? 'Bring back' : 'Set aside',
        onPress: (draft) => {
          dispatch({ type: 'saveQuest', quest: draft })
          dispatch({ type: 'setAside', questId: quest.id, aside: !quest.aside })
          onClose()
        },
      }}
    >
      <DeleteQuest quest={quest} onDelete={onClose} />
    </QuestEditor>
  )
}

function DeleteQuest({ quest, onDelete }: { quest: Quest; onDelete: () => void }) {
  const { dispatch } = useGame()
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="danger-zone">
      {confirming ? (
        <>
          <button
            className="btn danger small"
            onClick={() => {
              dispatch({ type: 'deleteQuest', questId: quest.id })
              onDelete()
            }}
          >
            Delete, keeping its XP
          </button>
          <button className="btn ghost small" onClick={() => setConfirming(false)}>Keep it</button>
        </>
      ) : (
        <button className="btn ghost small" onClick={() => setConfirming(true)}>Delete quest</button>
      )}
    </div>
  )
}
