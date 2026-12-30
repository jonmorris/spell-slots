import { useState, useSyncExternalStore } from 'react'
import { weekdaysInWords } from '../game/date'
import { byTime, EVERY_DAY, formatTime, isEvening, MOST_REMINDERS, REMINDER_LENGTH, reminderName } from '../game/reminders'
import { newId } from '../game/state'
import type { Reminder } from '../game/types'
import { canRemind, isAllowed, isInStep, onStep, sendTest, turnOn, type Turned } from '../remind'
import { useGame } from '../store'
import { ChevronRightIcon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import { Room } from '../ui/Still'
import { Switch } from '../ui/Switch'
import { Weekdays } from '../ui/Weekdays'

const ASKS = 'Each one sends a line about your day, or your own words. When you turn one on, your browser will ask to allow notifications.'
const STOPS = 'If you don’t open the app for two weeks, reminders stop until you do.'
const NOTES = {
  blocked: 'Notifications are blocked for Spell Slots. Allow them in your phone or browser settings, then try again.',
  unanswered: 'Reminders need your permission to send notifications. Turn one on again and choose Allow.',
  failed: 'That didn’t work. Check your connection and try again.',
  waiting: 'Your last change to reminders might not take effect until you’re back online.',
  sent: 'Test sent. It should arrive in a few seconds.',
}

const SEEN = 'Others may see them on your lock screen'
const NO_NAMES = `Works before ${formatTime('17:00')}, when “What it says” is empty`

/** What stands in for the list where a reminder could never arrive. */
const CANT = {
  install: 'On iPhone and iPad, reminders only work if you add Spell Slots to your Home Screen. It may start empty there, so export a backup below first. Then tap Share in your browser and Add to Home Screen, open it from there and import the backup.',
  preview: 'The preview can’t send reminders.',
  no: 'This browser can’t send reminders.',
}

const daysOf = ({ days }: Reminder) => {
  const sorted = [...days].sort().join('')
  return sorted === '12345' ? 'Weekdays' : sorted === '06' ? 'Weekends' : weekdaysInWords(days)
}

/** The reminders someone has set, and everything to do with them. */
export function Reminders() {
  const { state, dispatch } = useGame()
  const [can] = useState(canRemind)
  const [allowed, setAllowed] = useState(isAllowed)
  const [note, setNote] = useState<keyof typeof NOTES | null>(null)
  const [editing, setEditing] = useState<Reminder | null>(null)
  const inStep = useSyncExternalStore(onStep, isInStep)

  /** The browser may only be asked right after a tap, so this goes first. */
  const allow = async (): Promise<boolean> => {
    const turned: Turned = await turnOn()
    setAllowed(isAllowed())
    setNote(turned === 'on' ? null : turned)
    return turned === 'on'
  }

  const flip = async (reminder: Reminder, on: boolean) => {
    if (!on) setNote(null)
    if (!on || (await allow())) dispatch({ type: 'saveReminder', reminder: { ...reminder, on } })
  }

  const isNew = editing !== null && !state.reminders.some((r) => r.id === editing.id)
  const save = async (reminder: Reminder) => {
    setEditing(null)
    // Kept first, so nothing written is lost if the browser says no.
    dispatch({ type: 'saveReminder', reminder })
    if (isNew && (await allow())) dispatch({ type: 'saveReminder', reminder: { ...reminder, on: true } })
  }

  const usual = allowed ? STOPS : ASKS
  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">Reminders</h2>
      </div>
      {can !== 'yes' ? <p className="section-note block">{CANT[can]}</p> : (
        <>
          <ul className="reminders">
            {byTime(state.reminders).map((r) => {
              const name = reminderName(r)
              const time = formatTime(r.time)
              // Permission taken back in the browser turns them off, whatever was set here.
              const on = r.on && allowed
              return (
                <li className="reminder" data-on={on} key={r.id}>
                  <button className="reminder-open" onClick={() => setEditing(r)}>
                    <span className="sr-only">Change </span>
                    <span className="reminder-text">
                      <span className="reminder-time">{time}</span>
                      <span className="reminder-name">{[name, r.days.length === 7 ? null : daysOf(r)].filter(Boolean).join(' · ')}</span>
                    </span>
                    <ChevronRightIcon />
                  </button>
                  <button className="switch" role="switch" aria-checked={on} aria-label={`${name}, ${time}`} onClick={() => void flip(r, !on)} />
                </li>
              )
            })}
          </ul>
          <div className="danger-zone">
            {state.reminders.length < MOST_REMINDERS ? (
              <button className="btn small" onClick={() => setEditing({ id: newId(), time: '12:00', days: EVERY_DAY, on: false, text: '', names: false })}>Add a reminder</button>
            ) : null}
            <button
              className="btn ghost small"
              disabled={!allowed || !state.reminders.some((r) => r.on)}
              onClick={async () => setNote((await sendTest(state)) ? 'sent' : 'failed')}
            >
              Send a test
            </button>
          </div>
          <p className="section-note block" role="status">
            <Room of={[ASKS, STOPS, ...Object.values(NOTES)]}>{note ? NOTES[note] : allowed && !inStep ? NOTES.waiting : usual}</Room>
          </p>
        </>
      )}
      {editing ? (
        <ReminderSheet
          reminder={editing}
          isNew={isNew}
          onSave={(r) => void save(r)}
          onRemove={() => {
            dispatch({ type: 'removeReminder', id: editing.id })
            setEditing(null)
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </section>
  )
}

interface ReminderSheetProps {
  reminder: Reminder
  isNew: boolean
  onSave: (reminder: Reminder) => void
  onRemove: () => void
  onClose: () => void
}

function ReminderSheet({ reminder, isNew, onSave, onRemove, onClose }: ReminderSheetProps) {
  const [draft, setDraft] = useState(reminder)
  const change = (part: Partial<Reminder>) => setDraft({ ...draft, ...part })
  const text = draft.text.trim()
  /** Only a morning or afternoon line lists what is ahead. */
  const canName = !text && !isEvening(draft.time)
  return (
    <Sheet
      title={isNew ? 'New reminder' : 'Change reminder'}
      onClose={onClose}
      footer={
        <div className="sheet-actions">
          {isNew ? null : <button className="btn grow" onClick={onRemove}>Remove</button>}
          <button className="btn primary grow" disabled={!draft.time || draft.days.length === 0} onClick={() => onSave({ ...draft, text })}>
            {isNew ? 'Set reminder' : 'Save'}
          </button>
        </div>
      }
    >
      <div className="field">
        <label htmlFor="reminder-time">Time</label>
        <input id="reminder-time" type="time" value={draft.time} onChange={(e) => change({ time: e.target.value })} />
      </div>
      <div className="field" role="group" aria-labelledby="reminder-days">
        <span className="field-label" id="reminder-days">Days</span>
        <Weekdays value={draft.days} onChange={(days) => change({ days })} />
      </div>
      <div className="field">
        <label htmlFor="reminder-text">What it says</label>
        <input
          id="reminder-text"
          type="text"
          maxLength={REMINDER_LENGTH}
          value={draft.text}
          placeholder="Leave empty for a line about your day"
          onChange={(e) => change({ text: e.target.value })}
        />
      </div>
      <div className="gap-top">
        <Switch
          label="Show spell names"
          note={<Room of={[SEEN, NO_NAMES]}>{canName ? SEEN : NO_NAMES}</Room>}
          on={draft.names && canName}
          disabled={!canName}
          onChange={(names) => change({ names })}
        />
      </div>
    </Sheet>
  )
}
