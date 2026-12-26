import { useLayoutEffect, useRef, useState } from 'react'
import { NAME_LENGTH, SHARE_FROM, daysDone, winFile, winText, type Win } from '../game/share'
import { useGame } from '../store'
import { Sheet } from '../ui/Sheet'
import { BadgeFrame, knownFrame } from './LevelFrame'
import { drawCard } from './shareCard'

/** Offers the days something was done on, once there are a few. It asks nothing until it is tapped. */
export function ShareDays({ id, name }: { id: string; name: string }) {
  const { state } = useGame()
  const [open, setOpen] = useState(false)
  const days = daysDone(state, id)
  if (days < SHARE_FROM) return null
  return (
    <>
      <button className="btn ghost wide gap-top" onClick={() => setOpen(true)}>
        Share your {days} days
      </button>
      {open ? <ShareSheet win={{ kind: 'days', days, name: name.slice(0, NAME_LENGTH) }} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

export function ShareLevel({ level }: { level: number }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="btn ghost wide gap-top" onClick={() => setOpen(true)}>
        Share
      </button>
      {open ? <ShareSheet win={{ kind: 'level', level }} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

function canShare(file: File, text: string) {
  try {
    return navigator.canShare?.({ files: [file], text }) ?? false
  } catch {
    return false
  }
}

/** Shows the picture before it goes anywhere. It is made here, and leaves only through the phone's own share menu. */
function ShareSheet({ win: earned, onClose }: { win: Win; onClose: () => void }) {
  const { state } = useGame()
  const [win, setWin] = useState(earned)
  const [file, setFile] = useState<File | null>(null)
  const [failed, setFailed] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const crest = useRef<HTMLDivElement>(null)
  const text = winText(win)

  // Made ahead of the tap, because a browser opens its share menu only right after one.
  useLayoutEffect(() => {
    let current = true
    setFile(null)
    drawCard(canvas.current!, win, crest.current?.querySelector('svg') ?? null)
    canvas.current!.toBlob((blob) => {
      if (current && blob) setFile(new File([blob], winFile(win), { type: 'image/png' }))
    }, 'image/png')
    return () => { current = false }
  }, [win])

  const share = async (file: File) => {
    setFailed(false)
    try {
      await navigator.share({ files: [file], text })
    } catch (e) {
      // Closing the menu without choosing anything isn't a failure.
      if (!(e instanceof DOMException && e.name === 'AbortError')) setFailed(true)
    }
  }
  const save = (file: File) => {
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.click()
    URL.revokeObjectURL(url)
  }

  // Stays as it was while a new picture is made, so the buttons don't jump as someone types.
  const menu = useRef(false)
  if (file) menu.current = canShare(file, text)

  return (
    <Sheet
      title="Share this"
      subtitle="You choose where it goes."
      onClose={onClose}
      footer={
        <div className="sheet-actions">
          <button className={menu.current ? 'btn grow' : 'btn primary grow'} disabled={!file} onClick={() => file && save(file)}>
            Save picture
          </button>
          {menu.current ? (
            <button className="btn primary grow" disabled={!file} onClick={() => file && void share(file)}>
              Share
            </button>
          ) : null}
        </div>
      }
    >
      <canvas className="share-card" ref={canvas} role="img" aria-label={`The picture: ${text}`} />
      {win.kind === 'level' ? (
        <div className="share-crest" ref={crest}><BadgeFrame frame={knownFrame(state.settings.frame)} level={win.level} /></div>
      ) : (
        <div className="field">
          <label htmlFor="share-name">Name on the picture</label>
          <input
            id="share-name"
            type="text"
            maxLength={NAME_LENGTH}
            value={win.name}
            aria-describedby="share-name-note"
            onChange={(e) => setWin({ ...win, name: e.target.value })}
          />
          <p className="section-note block" id="share-name-note">Change it, or clear it to leave it off. Your spellbook stays the same.</p>
        </div>
      )}
      <p className="section-note block" role="status">{failed ? 'The share menu didn’t open. Save the picture instead.' : ''}</p>
    </Sheet>
  )
}
