import { useEffect, useMemo, useRef, useState } from 'react'
import { Waiting, Wordmark } from './ui.jsx'
import { dareIdeas, afterLine } from '../content/spice.js'
import { displayName } from '../session.js'
import { sfx, haptic } from '../game/audio.js'

const DURATIONS = [
  { value: 0, label: 'None' },
  { value: 30, label: '30s' },
  { value: 60, label: '1m' },
  { value: 120, label: '2m' },
  { value: 300, label: '5m' },
]

/**
 * The dare. On one phone it's passed across the table; online, the commander writes on
 * their phone and it appears on the performer's.
 */
export default function Dare({ state, act, me, prefs }) {
  const dare = state.dare
  const online = state.mode === 'online'
  const names = [displayName(state.players, 0), displayName(state.players, 1)]
  const colors = state.players.map((p) => p.color)
  const cmd = names[dare.commander]
  const perf = names[dare.performer]
  const role = !online ? 'both' : me === dare.commander ? 'commander' : 'performer'
  const closing = useMemo(() => afterLine(), [])
  const firstStage = useRef(dare.stage)

  // A little ceremony when the dare is revealed on the performer's phone.
  useEffect(() => {
    if (dare.stage === 'reveal' && firstStage.current !== 'reveal' && role !== 'commander') {
      sfx.reveal()
      if (prefs.vibration) haptic([40, 60, 40])
    }
    firstStage.current = dare.stage
  }, [dare.stage, role, prefs.vibration])

  const name = (i) => <span style={{ color: colors[i] }}>{names[i]}</span>

  let body
  if (dare.stage === 'write') {
    body =
      role === 'performer' ? (
        <div className="stage">
          <p className="sheet-kicker">The dare</p>
          <h1 className="title">{cmd} is deciding what you’ll do.</h1>
          {dare.passes > 0 && <p className="notice">You passed, and that’s fine. They’re picking something else.</p>}
          <Waiting>Writing</Waiting>
        </div>
      ) : (
        <Write
          key={dare.passes}
          heat={state.game.heat}
          headline={online ? `What will ${perf} do for you?` : `${cmd}, what will ${perf} do for you?`}
          note={
            dare.passes > 0
              ? `${perf} passed, and that’s always fine. Choose something else.`
              : online
                ? null
                : `${perf}, look away while ${cmd} writes.`
          }
          onSeal={(text, duration) => act({ type: 'seal', text, duration })}
        />
      )
  } else if (dare.stage === 'sealed') {
    body =
      role === 'commander' ? (
        <div className="stage">
          <Envelope />
          <h1 className="title">Sent.</h1>
          <Waiting>Waiting for {perf} to open it</Waiting>
          <button className="btn btn-text" onClick={() => act({ type: 'unseal' })}>
            Take it back and change it
          </button>
        </div>
      ) : (
        <div className="stage">
          <Envelope />
          <h1 className="title">{online ? `${cmd} has a dare for you.` : `Sealed. Hand the phone to ${perf}.`}</h1>
          <button className="btn btn-primary" onClick={() => act({ type: 'reveal' })}>
            {online ? 'Open it' : `${perf}, open it`}
          </button>
          {!online && (
            <button className="btn btn-text" onClick={() => act({ type: 'unseal' })}>
              Wait, let me change it
            </button>
          )}
        </div>
      )
  } else if (dare.stage === 'reveal') {
    body = (
      <div className="stage">
        <p className="sheet-kicker">
          {!online ? (
            <>
              {name(dare.commander)} commands {name(dare.performer)}
            </>
          ) : role === 'commander' ? (
            <>Your command to {name(dare.performer)}</>
          ) : (
            <>{name(dare.commander)}’s command to you</>
          )}
        </p>
        <div className="paper paper-note">
          <p className="paper-text">{dare.text}</p>
          <span className="paper-sign">— {cmd}</span>
        </div>
        {role === 'commander' ? (
          <Waiting>{perf} is reading it now</Waiting>
        ) : (
          <>
            {dare.duration > 0 && <DareTimer key={dare.text} seconds={dare.duration} vibration={prefs.vibration} />}
            <button className="btn btn-primary" onClick={() => act({ type: 'done' })}>
              Done
            </button>
            <button className="btn btn-text" onClick={() => act({ type: 'pass' })}>
              Pass. Ask for something else
            </button>
          </>
        )}
      </div>
    )
  } else {
    body = (
      <div className="stage">
        <p className="sheet-kicker">Dare done</p>
        <h1 className="title">{closing}</h1>
        <p className="block-text">
          {online && dare.performer === me
            ? 'Think you can turn the tables?'
            : `Think ${perf} can turn the tables?`}
        </p>
        <button className="btn btn-primary" onClick={() => act({ type: 'rematch' })}>
          Rematch
        </button>
        <button className="btn btn-secondary" onClick={() => act({ type: 'lobby' })}>
          Change the rules
        </button>
      </div>
    )
  }

  return (
    <main className="page page-dare">
      <nav className="topbar">
        <span />
        <Wordmark small />
      </nav>
      {body}
    </main>
  )
}

function Write({ heat, headline, note, onSeal }) {
  const [text, setText] = useState('')
  const [duration, setDuration] = useState(0)
  const [offset, setOffset] = useState(0)
  const ideas = useMemo(() => dareIdeas(heat), [heat])
  const shown = [0, 1, 2].map((i) => ideas[(offset + i) % ideas.length])

  return (
    <div className="stage stage-write">
      <p className="sheet-kicker">The dare</p>
      <h1 className="title">{headline}</h1>
      {note && <p className="notice">{note}</p>}
      <textarea
        className="dare-input"
        value={text}
        maxLength={280}
        rows={4}
        placeholder="Write your command…"
        onChange={(e) => setText(e.target.value)}
      />
      <div className="ideas">
        <div className="ideas-head">
          <span className="field-label">Or take an idea</span>
          <button className="btn btn-text small" onClick={() => setOffset((o) => o + 3)}>
            Show others
          </button>
        </div>
        {shown.map((idea) => (
          <button key={idea} className="idea" onClick={() => setText(idea)}>
            {idea}
          </button>
        ))}
      </div>
      <div className="field">
        <span className="field-label">Timer</span>
        <div className="options" role="radiogroup" aria-label="Timer">
          {DURATIONS.map((d) => (
            <button
              key={d.value}
              type="button"
              role="radio"
              aria-checked={duration === d.value}
              onClick={() => setDuration(d.value)}
            >
              <span className="options-label">{d.label}</span>
            </button>
          ))}
        </div>
      </div>
      <button className="btn btn-primary" disabled={!text.trim()} onClick={() => onSeal(text, duration)}>
        Seal it
      </button>
    </div>
  )
}

function Envelope() {
  return (
    <div className="envelope" aria-hidden="true">
      <span className="envelope-seal">T</span>
    </div>
  )
}

function DareTimer({ seconds, vibration }) {
  const [left, setLeft] = useState(seconds)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    if (!running) return
    const started = performance.now()
    const from = left
    const id = setInterval(() => {
      const next = Math.max(0, from - (performance.now() - started) / 1000)
      setLeft(next)
      if (next <= 0) {
        clearInterval(id)
        setRunning(false)
        sfx.reveal()
        if (vibration) haptic([200, 100, 200])
      }
    }, 200)
    return () => clearInterval(id)
    // `left` is read once per start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running])

  const whole = Math.ceil(left)
  const done = left <= 0
  return (
    <div className="timer">
      <div className="timer-face" style={{ '--p': 1 - left / seconds }}>
        <span>{done ? 'Time' : `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`}</span>
      </div>
      {done ? (
        <button
          className="btn btn-text small"
          onClick={() => {
            setLeft(seconds)
            setRunning(false)
          }}
        >
          Reset
        </button>
      ) : (
        <button className="btn btn-text small" onClick={() => setRunning((r) => !r)}>
          {running ? 'Pause timer' : left < seconds ? 'Resume timer' : 'Start timer'}
        </button>
      )}
    </div>
  )
}
