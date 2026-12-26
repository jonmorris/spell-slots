import { useState } from 'react'

interface InlineAddProps {
  label: string
  onAdd: (name: string) => void
  /** Adds what was typed when the player moves on without pressing Add, so it isn't lost. */
  addOnLeave?: boolean
}

/** A text box that adds one thing at a time. */
export function InlineAdd({ label, onAdd, addOnLeave }: InlineAddProps) {
  const [text, setText] = useState('')
  const add = () => {
    if (!text.trim()) return
    onAdd(text)
    setText('')
  }
  return (
    <form
      className="inline-add"
      onSubmit={(e) => {
        e.preventDefault()
        add()
      }}
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        // Switching to another app also blurs it, but it keeps its place, so half a word isn't added.
        onBlur={(e) => addOnLeave && document.activeElement !== e.currentTarget && add()}
        placeholder={`${label}…`}
        aria-label={label}
        autoComplete="off"
        enterKeyHint="done"
      />
      <button className="btn small" type="submit" disabled={!text.trim()}>
        Add
      </button>
    </form>
  )
}
