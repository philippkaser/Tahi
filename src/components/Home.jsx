import { useState } from 'react'
import { Wordmark } from './ui.jsx'
import { unlockAudio } from '../game/audio.js'

export default function Home({ profile, setProfile, inviteCode, notice, onCreate, onJoin, onLocal }) {
  const [code, setCode] = useState(inviteCode)
  const invited = inviteCode.length === 4
  const validCode = /^[A-Z0-9]{4}$/.test(code)

  const join = (e) => {
    e.preventDefault()
    if (!validCode) return
    unlockAudio()
    onJoin(code)
  }

  return (
    <main className="page page-home">
      <header className="masthead">
        <Wordmark />
        <p className="tagline">Push &amp; tease. A game for two.</p>
      </header>

      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}

      <label className="field">
        <span className="field-label">Your name</span>
        <input
          className="text-input"
          value={profile.name}
          maxLength={14}
          placeholder="What should they call you?"
          autoComplete="nickname"
          enterKeyHint="done"
          onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
        />
      </label>

      {invited ? (
        <section className="block block-invite">
          <h2 className="block-title">You’ve been invited</h2>
          <p className="block-text">Room {inviteCode} is waiting for you.</p>
          <form onSubmit={join}>
            <button className="btn btn-primary" type="submit">
              Join room {inviteCode}
            </button>
          </form>
        </section>
      ) : (
        <section className="block">
          <h2 className="block-title">Two phones</h2>
          <p className="block-text">Play from anywhere. One of you opens a room and sends the code.</p>
          <button
            className="btn btn-primary"
            onClick={() => {
              unlockAudio()
              onCreate()
            }}
          >
            Open a room
          </button>
          <form className="join-row" onSubmit={join}>
            <input
              className="text-input code-input"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))}
              placeholder="CODE"
              aria-label="Room code"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              inputMode="text"
              enterKeyHint="go"
            />
            <button className="btn btn-secondary" type="submit" disabled={!validCode}>
              Join
            </button>
          </form>
        </section>
      )}

      <section className="block">
        <h2 className="block-title">One phone</h2>
        <p className="block-text">Lay it flat on the bed between you. You each play from your own end.</p>
        <button className="btn btn-secondary" onClick={onLocal}>
          Play on this phone
        </button>
      </section>

      <p className="fine">18+ only. Anyone can pass on any dare.</p>
    </main>
  )
}
