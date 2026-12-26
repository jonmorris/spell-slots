import { useState } from 'react'
import { fromTemplate, TEMPLATES, type QuestDraft, type QuestTemplate } from '../game/quests'
import { newId } from '../game/state'
import { useGame } from '../store'
import { CheckIcon, ChevronRightIcon, CloseIcon } from '../ui/icons'
import { InlineAdd } from '../ui/InlineAdd'
import { Sheet } from '../ui/Sheet'
import { QuestEditor } from './QuestEditor'

type Step = 'pick' | 'ask' | 'choose' | 'edit'

const blank = (): QuestDraft => ({ id: newId(), name: '', groups: [{ id: newId(), name: '', tasks: [] }] })

/** Asks a question or two and turns the answers into a quest, which can be changed before it is saved. */
export function NewQuest({ onClose }: { onClose: () => void }) {
  const { dispatch } = useGame()
  const [step, setStep] = useState<Step>('pick')
  const [template, setTemplate] = useState<QuestTemplate | null>(null)
  const [answers, setAnswers] = useState<string[]>([])
  const [tasks, setTasks] = useState<QuestTemplate['tasks']>([])
  const [draft, setDraft] = useState<QuestDraft>(blank)
  /** The answers the draft came from. Going back and on again without changing one keeps what was edited. */
  const [madeFrom, setMadeFrom] = useState('')
  const [missing, setMissing] = useState('')

  const go = (next: Step) => {
    setMissing('')
    setStep(next)
  }
  const edit = (from: string, make: () => QuestDraft) => {
    if (from !== madeFrom) setDraft(make())
    setMadeFrom(from)
    go('edit')
  }
  const note = <p className="section-note" role="status">{missing}</p>
  const back = (to: Step) => <button className="btn ghost" onClick={() => go(to)}>Back</button>

  if (step === 'pick' || (!template && step !== 'edit'))
    return (
      <Sheet
        key="pick"
        title="New quest"
        subtitle="Answer a question or two and get a list you can change."
        onClose={onClose}
        footer={(
          <button
            className="btn wide gap-top"
            onClick={() => {
              setTemplate(null)
              edit('scratch', blank)
            }}
          >
            Start from scratch
          </button>
        )}
      >
        {TEMPLATES.map((t) => (
          <div className="book-row" key={t.id}>
            <button
              className="book-open with-chevron"
              onClick={() => {
                setTemplate(t)
                if (t !== template) {
                  setAnswers([])
                  setTasks(t.tasks)
                }
                go(t.ask ? 'ask' : 'choose')
              }}
            >
              <span>
                <span className="pick-name">{t.name}</span>
                <span className="section-note">{t.about}</span>
              </span>
              <ChevronRightIcon />
            </button>
          </div>
        ))}
      </Sheet>
    )

  if (step === 'ask' && template?.ask) {
    const { title, label, example, many } = template.ask
    return (
      <Sheet
        key="ask"
        title={title}
        subtitle={many ? 'Each person gets a list of their own.' : undefined}
        onClose={onClose}
        footer={(
          <>
            {note}
            <div className="sheet-actions">
              {back('pick')}
              <button className="btn primary grow" onClick={() => (many && answers.length === 0 ? setMissing('Add at least one person first.') : go('choose'))}>
                Next
              </button>
            </div>
          </>
        )}
      >
        {many ? (
          <>
            {answers.length > 0 ? (
              <ul className="chips">
                {answers.map((a) => (
                  <li key={a}>
                    <button className="chip" aria-label={`Remove ${a}`} onClick={() => setAnswers(answers.filter((x) => x !== a))}>
                      {a}
                      <CloseIcon />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <InlineAdd addOnLeave label={label} onAdd={(name) => setAnswers((all) => (all.includes(name.trim()) ? all : [...all, name.trim()]))} />
          </>
        ) : (
          <div className="field">
            <label htmlFor="quest-answer">{label}</label>
            <input
              id="quest-answer"
              type="text"
              autoComplete="off"
              value={answers[0] ?? ''}
              placeholder={example}
              onChange={(e) => setAnswers([e.target.value])}
              onKeyDown={(e) => {
                if (e.key === 'Enter') go('choose')
              }}
            />
          </div>
        )}
      </Sheet>
    )
  }

  if (step === 'choose' && template)
    return (
      <Sheet
        key="choose"
        title={template.choose}
        onClose={onClose}
        footer={(
          <>
            {note}
            <div className="sheet-actions">
              {back(template.ask ? 'ask' : 'pick')}
              <button
                className="btn primary grow"
                onClick={() => {
                  const chosen = tasks.filter((t) => t.on).map((t) => t.name)
                  if (chosen.length === 0) return setMissing('Choose at least one task first.')
                  const given = answers.map((a) => a.trim()).filter(Boolean)
                  edit(JSON.stringify([template.id, given, chosen]), () => fromTemplate(template, given, chosen))
                }}
              >
                Next
              </button>
            </div>
          </>
        )}
      >
        <div data-tier="0">
          {tasks.map((t) => (
            <div className="cantrip" key={t.name}>
              <button className="cantrip-main" role="checkbox" aria-checked={t.on} onClick={() => setTasks(tasks.map((x) => (x === t ? { ...x, on: !x.on } : x)))}>
                <span className={t.on ? 'cantrip-box picked' : 'cantrip-box'}>{t.on ? <CheckIcon /> : null}</span>
                <span className="cantrip-name">{t.name}</span>
              </button>
            </div>
          ))}
        </div>
        <InlineAdd
          addOnLeave
          label="Something else"
          onAdd={(name) => setTasks((all) => [...all.filter((t) => t.name !== name.trim()), { name: name.trim(), on: true }])}
        />
      </Sheet>
    )

  return (
    <QuestEditor
      key="edit"
      title={template ? 'Your quest' : 'New quest'}
      subtitle={template ? 'Change anything you like. You can edit it later too.' : 'Give it a name and some tasks. You can sort them into groups too.'}
      start={draft}
      saveLabel="Create quest"
      onSave={(quest) => {
        dispatch({ type: 'saveQuest', quest })
        onClose()
      }}
      onClose={onClose}
      beside={{
        label: 'Back',
        onPress: (edited) => {
          setDraft(edited)
          go(template ? 'choose' : 'pick')
        },
      }}
    />
  )
}
