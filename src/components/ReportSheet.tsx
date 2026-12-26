import { useState } from 'react'
import { CONTACT } from '../contact'
import { mailLink, reportDetails, reportText } from '../report'
import { Room } from '../ui/Still'
import { Sheet } from '../ui/Sheet'

const HOW = CONTACT
  ? 'Email opens your mail app with this filled in. Nothing is sent until you send it there.'
  : 'This preview can’t email a report yet, but you can copy it.'
const COPIED = CONTACT ? `Copied. Paste it into an email to ${CONTACT}.` : 'Copied. Paste it into a message.'
const BLOCKED = CONTACT
  ? `This browser blocked copying. Select your report above, copy it and email it to ${CONTACT}.`
  : 'This browser blocked copying. Select your report above and copy it.'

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
        <textarea id="report-said" rows={4} value={said} onChange={(e) => { setSaid(e.target.value); setNote(HOW) }} placeholder="What you did, and what went wrong" />
      </div>
      <div className="field">
        <span className="field-label" id="report-details">{note === BLOCKED ? 'Your report' : 'Also included'}</span>
        {/* All of it in one piece when it has to be selected by hand. */}
        <div className="report-details" aria-labelledby="report-details" role="group">
          {(note === BLOCKED ? reportText(said, details) : details).split('\n').map((line, i) => <div key={i}>{line || '\u00a0'}</div>)}
        </div>
      </div>
    </Sheet>
  )
}
