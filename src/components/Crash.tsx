import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { exportStored, hasStored } from '../game/storage'
import { forgetPlace } from '../place'
import { CAN_REPORT } from '../report'
import { ReportSheet } from './ReportSheet'

/**
 * Shows a way out when the app can't draw a screen, where React would leave the page blank.
 *
 * It goes around everything, the store too. What broke the screen is then never saved, since the
 * store only saves what could be drawn. Nothing in here may use the store.
 */
export class CatchCrash extends Component<{ children: ReactNode }, { crash: { error: unknown } | null }> {
  state: { crash: { error: unknown } | null } = { crash: null }

  static getDerivedStateFromError(error: unknown) {
    return { crash: { error } }
  }

  render() {
    return this.state.crash ? <Crash error={this.state.crash.error} /> : this.props.children
  }
}

function Crash({ error }: { error: unknown }) {
  const [saved] = useState(hasStored)
  const [reporting, setReporting] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)

  // What had the keyboard's place is gone. This also reads the heading out.
  useEffect(() => heading.current?.focus(), [])

  const reload = () => {
    // The screen that broke would open again otherwise.
    forgetPlace()
    location.reload()
  }

  return (
    <main className="app page">
      <h1 className="day-line" ref={heading} tabIndex={-1}>Something went wrong</h1>
      <p>The app hit a problem and can’t show this screen. Reloading usually fixes it.</p>
      {saved ? (
        <p>Your character is still saved on this device, but your last change may be missing. If this keeps happening, export a backup to keep a copy.</p>
      ) : null}
      <button className="btn primary wide gap-top" onClick={reload}>Reload</button>
      <div className="danger-zone">
        {saved ? <button className="btn small" onClick={() => exportStored()}>Export backup</button> : null}
        {CAN_REPORT ? <button className="btn small" onClick={() => setReporting(true)}>Report a problem</button> : null}
      </div>
      {reporting ? <ReportSheet error={error} onClose={() => setReporting(false)} /> : null}
    </main>
  )
}
