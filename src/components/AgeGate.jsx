import { useState } from 'react'
import Ambient from './Ambient.jsx'

export default function AgeGate({ onAccept }) {
  const [declined, setDeclined] = useState(false)

  return (
    <main className="screen-menu">
      <Ambient />
      <div className="menu-column gate">
        <Logo />
        {declined ? (
          <section className="card center">
            <h2>No worries 💜</h2>
            <p className="muted">This one’s just for grown-ups. Come back any time.</p>
            <button className="btn ghost" onClick={() => setDeclined(false)}>
              Go back
            </button>
          </section>
        ) : (
          <section className="card">
            <p className="eyebrow">Before you play</p>
            <h2>An arena game for two consenting adults.</h2>
            <ul className="rules">
              <li>
                <span>🔞</span> 18+ only. Expect sexual themes and dares.
              </li>
              <li>
                <span>💬</span> Play with someone you’re intimate with — and agree on limits first.
              </li>
              <li>
                <span>🛑</span> Either of you can pass on any dare, any time. No questions asked.
              </li>
            </ul>
            <button className="btn primary big" onClick={onAccept}>
              We’re both 18+ — let us in
            </button>
            <button className="btn ghost" onClick={() => setDeclined(true)}>
              Not for us
            </button>
          </section>
        )}
      </div>
    </main>
  )
}

export function Logo({ small = false }) {
  return (
    <header className={small ? 'logo small' : 'logo'}>
      <h1>
        Tahi<span className="logo-heart">♥</span>
      </h1>
      <p>a game of push &amp; tease</p>
    </header>
  )
}
