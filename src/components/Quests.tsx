import { useEffect, useRef, useState } from 'react'
import { hintFor } from '../game/intro'
import { isIntro, nextTask, questsToday, taskLabel, tasksOf } from '../game/quests'
import { knownCantrips } from '../game/state'
import type { Quest, QuestTask } from '../game/types'
import type { Place, Tab } from '../place'
import { useGame } from '../store'
import { count } from '../ui/count'
import { CheckIcon, ChevronRightIcon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import { Room } from '../ui/Still'
import { SideQuest } from './SideQuest'

/** How long a task stays ticked on its line before the next one takes its place, so a slip can be undone right there. */
const STAYS = 1600

const FINISH = 'Nothing left to do. Check it off to finish.'

/** How far along a list of tasks is. One not begun says how much there is instead. */
export function tally(tasks: QuestTask[]): string {
  const done = tasks.filter((t) => t.doneOn).length
  return done === 0 ? `${count(tasks.length, 'task')} to do` : `${done} of ${tasks.length} done`
}

interface ShowProps {
  open: (tab: Tab, page?: Partial<Place>) => void
  openLog: () => void
}

/** Everything on today that needs no slot and is only done once: a line for each open quest, then the side quest. */
export function Quests({ open, openLog }: ShowProps) {
  const { state } = useGame()
  const [openId, setOpenId] = useState<string | null>(null)
  const quests = questsToday(state)
  const opened = quests.find((q) => q.id === openId)
  return (
    <section className="section" data-tier="0" aria-label="Quests">
      <div className="section-head">
        <h2 className="section-title">Quests</h2>
        <span className="section-note">No slot needed</span>
      </div>
      {quests.map((q) => (
        isIntro(q) && !q.doneOn
          ? <IntroLine quest={q} onOpen={() => setOpenId(q.id)} key={q.id} />
          : <QuestLine quest={q} onOpen={() => setOpenId(q.id)} key={q.id} />
      ))}
      <SideQuest />
      {opened && isIntro(opened) ? <IntroSheet quest={opened} open={open} openLog={openLog} onClose={() => setOpenId(null)} /> : null}
      {opened && !isIntro(opened) ? <QuestSheet quest={opened} onClose={() => setOpenId(null)} /> : null}
    </section>
  )
}

/** What a quest's line says. It changes by itself, so it keeps room for the longest thing it can say today. */
function LineText({ quest, name, note }: { quest: Quest; name: string; note: string }) {
  const { state } = useGame()
  const names = quest.groups.flatMap((g) => g.tasks.filter((t) => !t.doneOn || t.doneOn === state.today).map((t) => taskLabel(g, t)))
  return (
    <span className="quest-body">
      <span className="cantrip-name"><Room of={[quest.name, ...names]}>{name}</Room></span>
      <small><Room of={[`${quest.name} · ${tally(tasksOf(quest))}`, FINISH]}>{note}</Room></small>
    </span>
  )
}

/** A quest's next task. The box completes it, and the rest of the line opens the whole list. */
function QuestLine({ quest, onOpen }: { quest: Quest; onOpen: () => void }) {
  const { dispatch } = useGame()
  /** Read out when the line moves on by itself. */
  const [said, setSaid] = useState('')
  const [ticked, setTicked] = useState<string | null>(null)
  const latest = useRef(quest)
  latest.current = quest
  useEffect(() => {
    if (!ticked) return
    const timer = window.setTimeout(() => {
      setTicked(null)
      const next = nextTask(latest.current)
      setSaid(next ? `Next: ${taskLabel(next.group, next.task)}` : 'Quest complete')
    }, STAYS)
    return () => window.clearTimeout(timer)
  }, [ticked])

  const group = quest.groups.find((g) => g.tasks.some((t) => t.id === ticked && t.doneOn))
  const just = group ? { group, task: group.tasks.find((t) => t.id === ticked)! } : null
  const shown = just ?? nextTask(quest)

  const body = (name: string, note: string) => <LineText quest={quest} name={name} note={note} />

  const announced = <span className="sr-only" aria-live="polite">{said}</span>

  if (!shown && !quest.doneOn)
    return (
      <div className="cantrip quest-line">
        {announced}
        <button className="quest-tick" aria-label={`Finish ${quest.name}`} onClick={() => dispatch({ type: 'finishQuest', questId: quest.id })}>
          <span className="cantrip-box" />
        </button>
        <button className="quest-open" aria-haspopup="dialog" onClick={onOpen}>
          {body(quest.name, FINISH)}
          <ChevronRightIcon />
        </button>
      </div>
    )

  if (!shown)
    return (
      <div className="cantrip quest-line done">
        {announced}
        <button className="quest-open" aria-haspopup="dialog" onClick={onOpen}>
          <span className="cantrip-box"><CheckIcon /></span>
          {body(quest.name, 'Quest complete')}
          <ChevronRightIcon />
        </button>
      </div>
    )

  const label = taskLabel(shown.group, shown.task)
  const done = shown.task.doneOn !== null
  return (
    <div className={done ? 'cantrip quest-line done' : 'cantrip quest-line'}>
      {announced}
      <button
        className="quest-tick"
        aria-pressed={done}
        aria-label={label}
        onClick={() => {
          setSaid('')
          setTicked(done ? null : shown.task.id)
          dispatch({ type: 'toggleTask', questId: quest.id, taskId: shown.task.id })
        }}
      >
        <span className="cantrip-box">{done ? <CheckIcon /> : null}</span>
      </button>
      <button className="quest-open" aria-haspopup="dialog" onClick={onOpen}>
        {body(label, `${quest.name} · ${tally(tasksOf(quest))}`)}
        <ChevronRightIcon />
      </button>
    </div>
  )
}

/** The intro's next step. Its box isn't a button, because the step completes when it is done in the app. */
function IntroLine({ quest, onOpen }: { quest: Quest; onOpen: () => void }) {
  const next = nextTask(quest)
  const first = useRef(next?.task.id)
  if (!next) return null
  return (
    <div className="cantrip quest-line">
      <span className="sr-only" aria-live="polite">{next.task.id === first.current ? '' : `Next: ${next.task.name}`}</span>
      <button className="quest-open" aria-haspopup="dialog" onClick={onOpen}>
        <span className="cantrip-box" />
        <LineText quest={quest} name={next.task.name} note={`${quest.name} · ${tally(tasksOf(quest))}`} />
        <ChevronRightIcon />
      </button>
    </div>
  )
}

/** Every step of the intro, with a way to the screen each is done on. */
function IntroSheet({ quest, open, openLog, onClose }: ShowProps & { quest: Quest; onClose: () => void }) {
  const { state } = useGame()
  /** Steps done right here, or by carrying on, have nowhere to go. */
  const ways: Record<string, (() => void) | undefined> = {
    'intro-cantrip': knownCantrips(state).length === 0 ? () => open('spellbook', { shelf: 'cantrips' }) : undefined,
    'intro-ahead': () => open('today', { day: 'tomorrow' }),
    'intro-tree': () => open('spellbook', { shelf: 'tree' }),
    'intro-own': () => open('spellbook'),
    'intro-xp': openLog,
    'intro-ward': () => open('today', { day: 'tomorrow' }),
  }
  return (
    <Sheet
      title={quest.name}
      subtitle={quest.doneOn ? 'Quest complete' : `${tally(tasksOf(quest))}. Each one checks itself off when you do it.`}
      onClose={onClose}
      footer={<button className="btn primary wide gap-top" onClick={onClose}>Done</button>}
    >
      {quest.groups.map((g) => (
        <section className="quest-group" data-tier="0" key={g.id}>
          <div className="section-head">
            <h3 className="section-title">{g.name}</h3>
            <span className="section-note">{tally(g.tasks)}</span>
          </div>
          {g.tasks.map((t) => {
            const show = t.doneOn ? undefined : ways[t.id]
            return (
              <div className={t.doneOn ? 'cantrip done' : 'cantrip'} key={t.id}>
                <div className="cantrip-main">
                  <span className="cantrip-box">{t.doneOn ? <CheckIcon /> : null}</span>
                  <span className="quest-body">
                    <span className="cantrip-name">{t.name}</span>
                    {t.doneOn ? <span className="sr-only"> Done</span> : <small>{hintFor(t.id)}</small>}
                  </span>
                </div>
                {show ? (
                  <button className="btn small quest-show" aria-label={`Show me: ${t.name}`} onClick={() => { onClose(); show() }}>
                    Show me
                  </button>
                ) : null}
              </div>
            )
          })}
        </section>
      ))}
      {quest.doneOn ? null : <DeleteQuest quest={quest} onDelete={onClose} />}
    </Sheet>
  )
}

function QuestSheet({ quest, onClose }: { quest: Quest; onClose: () => void }) {
  const { dispatch } = useGame()
  return (
    <Sheet
      title={quest.name}
      subtitle={quest.doneOn ? 'Quest complete' : tally(tasksOf(quest))}
      onClose={onClose}
      footer={<button className="btn primary wide gap-top" onClick={onClose}>Done</button>}
    >
      <TaskList quest={quest} onToggle={(taskId) => dispatch({ type: 'toggleTask', questId: quest.id, taskId })} />
    </Sheet>
  )
}

/** Every task, in its groups. Without `onToggle` it is only to look at, as it is anywhere but on today. */
export function TaskList({ quest, onToggle }: { quest: Quest; onToggle?: (taskId: string) => void }) {
  const { state } = useGame()
  return (
    <>
      {quest.groups.map((g) => (
        <section className="quest-group" data-tier="0" key={g.id}>
          {g.name ? (
            <div className="section-head">
              <h3 className="section-title">{g.name}</h3>
              <span className="section-note">{g.tasks.length > 0 ? tally(g.tasks) : 'Nothing here yet'}</span>
            </div>
          ) : null}
          {g.tasks.map((t) => {
            const row = (
              <>
                <span className="cantrip-box">{t.doneOn ? <CheckIcon /> : null}</span>
                <span className="cantrip-name">{t.name}</span>
              </>
            )
            // Only today can be undone. Not `disabled`, which a keyboard would skip without a word.
            const fixed = t.doneOn !== null && t.doneOn !== state.today
            return (
              <div className={t.doneOn ? 'cantrip done' : 'cantrip'} key={t.id}>
                {onToggle ? (
                  <button className="cantrip-main" aria-pressed={t.doneOn !== null} aria-disabled={fixed} onClick={fixed ? undefined : () => onToggle(t.id)}>
                    {row}
                  </button>
                ) : (
                  <div className="cantrip-main">{row}</div>
                )}
              </div>
            )
          })}
        </section>
      ))}
    </>
  )
}

export function DeleteQuest({ quest, onDelete }: { quest: Quest; onDelete: () => void }) {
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
            Delete it, but keep the XP
          </button>
          <button className="btn ghost small" onClick={() => setConfirming(false)}>Keep it</button>
        </>
      ) : (
        <button className="btn ghost small" onClick={() => setConfirming(true)}>Delete quest</button>
      )}
    </div>
  )
}
