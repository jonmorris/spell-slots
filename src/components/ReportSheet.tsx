import { useState } from 'react'
import { CONTACT } from '../contact'
import { mailLink, reportDetails, reportText } from '../report'
import { Room } from '../ui/Still'
import { Sheet } from '../ui/Sheet'

const HOW = CONTACT
  ? 'Email opens your mail app with this filled in. Nothing is sent until you send it there.'
  : 'This preview has no address to write to yet, so you can only copy it.'
const COPIED = 'Copied. Paste it into a message.'
const BLOCKED = 'This browser blocked copying. Select the text above and copy it.'

/** Writing down a problem. The app sends nothing itself: the person emails it or copies it. */
export function ReportSheet({ error, onClose }: { error?: unknown; onClose: () => void }) {
  const [said, setSaid] = useState('')
  const [details] = useState(() => reportDetails(error))
  const [note, setNote] = useState(HOW)

  const copy = () => {
    const text = navigator.clipboard?.writeText(reportText(said, details)) ?? Promise.reject()
    text.then(() => setNote(COPIED), () => setNote(BLOCKED))
  }

  return (
    <Sheet
      title="Report a problem"
      onClose={onClose}
      footer={
        <>
          <p className="section-note" role="status"><Room of={[HOW, COPIED, BLOCKED]}>{note}</Room></p>
          <div className="sheet-actions">
            <button className={`btn grow ${CONTACT ? '' : 'primary'}`} onClick={copy}>Copy</button>
            {CONTACT ? <a className="btn primary grow" href={mailLink(CONTACT, said, details)}>Email</a> : null}
          </div>
        </>
      }
    >
      <div className="field">
        <label htmlFor="report-said">What happened?</label>
        <textarea id="report-said" value={said} onChange={(e) => { setSaid(e.target.value); setNote(HOW) }} placeholder="What you did, and what went wrong" />
      </div>
      <div className="field">
        <span className="field-label" id="report-details">Also included</span>
        <pre className="report-details" aria-labelledby="report-details" role="group">{details}</pre>
      </div>
    </Sheet>
  )
}
