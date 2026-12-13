import { useState } from 'react'
import { Wordmark } from './ui.jsx'

export default function AgeGate({ onAccept }) {
  const [declined, setDeclined] = useState(false)
  return (
    <main className="page page-gate">
      <Wordmark />
      {declined ? (
        <div className="gate-body">
          <p className="lede">No problem. This one is only for grown-ups.</p>
          <button className="btn btn-secondary" onClick={() => setDeclined(false)}>
            Go back
          </button>
        </div>
      ) : (
        <div className="gate-body">
          <p className="lede">
            A push-and-tease arena game for two consenting adults. Expect sexual themes and dares.
          </p>
          <ol className="house-rules">
            <li>Both of you are 18 or older.</li>
            <li>You’re playing with someone you’re intimate with, and you’ve talked about limits.</li>
            <li>Either of you can pass on any dare, at any time. No questions.</li>
          </ol>
          <button className="btn btn-primary" onClick={onAccept}>
            We’re both 18+ and agree
          </button>
          <button className="btn btn-text" onClick={() => setDeclined(true)}>
            Leave
          </button>
        </div>
      )}
    </main>
  )
}
