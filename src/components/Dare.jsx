import { useEffect, useMemo, useState } from 'react'
import Ambient from './Ambient.jsx'
import { dareIdeas, afterLine } from '../content/spice.js'
import { sfx, haptic } from '../game/audio.js'

const DURATIONS = [
  { label: 'No timer', s: 0 },
  { label: '30 s', s: 30 },
  { label: '1 min', s: 60 },
  { label: '2 min', s: 120 },
  { label: '5 min', s: 300 },
]

export default function Dare({ settings, names, commander, performer, onRematch, onMenu }) {
  const [stage, setStage] = useState('write') // write → sealed → reveal → done
  const [text, setText] = useState('')
  const [duration, setDuration] = useState(0)
  const [passed, setPassed] = useState(0)
  const [ideaOffset, setIdeaOffset] = useState(0)
  const ideas = useMemo(() => dareIdeas(settings.heat), [settings.heat])
  const shown = [0, 1, 2].map((i) => ideas[(ideaOffset + i) % ideas.length])
  const cmd = names[commander]
  const perf = names[performer]
  const cmdColor = settings.colors[commander]
  const perfColor = settings.colors[performer]
  const closing = useMemo(() => afterLine(), [])

  const who = (i) => <b style={{ color: settings.colors[i] }}>{names[i]}</b>

  return (
    <main className="screen-menu dare-screen" style={{ '--cmd': cmdColor, '--perf': perfColor }}>
      <Ambient />
      <div className="menu-column">
        {stage === 'write' && (
          <section className="card">
            <p className="eyebrow">The dare</p>
            <h2>
              {who(commander)}, what will {who(performer)} do for you?
            </h2>
            {passed > 0 ? (
              <p className="notice">
                {perf} passed — and that’s always okay. Pick something else 💋
              </p>
            ) : (
              <p className="muted">
                {perf}, no peeking 👀 — {cmd} is choosing your fate.
              </p>
            )}

            <textarea
              className="dare-input"
              value={text}
              maxLength={280}
              rows={4}
              placeholder="Type your command…"
              onChange={(e) => setText(e.target.value)}
            />

            <div className="ideas">
              <div className="ideas-head">
                <span className="field-label">Need inspiration?</span>
                <button className="btn tiny" onClick={() => setIdeaOffset((o) => o + 3)}>
                  🎲 More ideas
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
              <div className="segmented wrap">
                {DURATIONS.map((d) => (
                  <button key={d.s} className={duration === d.s ? 'on' : ''} onClick={() => setDuration(d.s)}>
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <button className="btn primary big" disabled={!text.trim()} onClick={() => setStage('sealed')}>
              Seal it 🔒
            </button>
          </section>
        )}

        {stage === 'sealed' && (
          <section className="card center sealed">
            <div className="envelope">💌</div>
            <h2>Sealed.</h2>
            <p className="muted">
              Hand the phone to {who(performer)}.
            </p>
            <button
              className="btn primary big pulse"
              onClick={() => {
                sfx.reveal()
                if (settings.vibration) haptic([40, 60, 40])
                setStage('reveal')
              }}
            >
              {perf}, tap to reveal
            </button>
            <button className="btn ghost" onClick={() => setStage('write')}>
              Wait, let me change it
            </button>
          </section>
        )}

        {stage === 'reveal' && (
          <section className="card center reveal">
            <p className="eyebrow">
              {who(commander)} commands {who(performer)}
            </p>
            <blockquote className="dare-text">“{text.trim()}”</blockquote>
            {duration > 0 && <DareTimer seconds={duration} vibration={settings.vibration} />}
            <button className="btn primary big" onClick={() => setStage('done')}>
              Done 😈
            </button>
            <button
              className="btn ghost"
              onClick={() => {
                setPassed((n) => n + 1)
                setText('')
                setStage('write')
              }}
            >
              Pass — ask for something else
            </button>
          </section>
        )}

        {stage === 'done' && (
          <section className="card center">
            <div className="envelope">🔥</div>
            <h2>{closing}</h2>
            <p className="muted">
              Think you can turn the tables, {who(performer)}?
            </p>
            <button className="btn primary big" onClick={onRematch}>
              Rematch 🔁
            </button>
            <button className="btn ghost" onClick={onMenu}>
              Change settings
            </button>
          </section>
        )}
      </div>
    </main>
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
    // `left` is captured once per start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running])

  const pct = 1 - left / seconds
  const m = Math.floor(Math.ceil(left) / 60)
  const s = Math.ceil(left) % 60
  const done = left <= 0

  return (
    <div className="timer">
      <div className="timer-ring" style={{ '--p': pct }}>
        <span>{done ? 'Time!' : `${m}:${String(s).padStart(2, '0')}`}</span>
      </div>
      {!done && (
        <button className="btn tiny" onClick={() => setRunning((r) => !r)}>
          {running ? 'Pause' : left < seconds ? 'Resume' : 'Start timer'}
        </button>
      )}
      {done && (
        <button
          className="btn tiny"
          onClick={() => {
            setLeft(seconds)
            setRunning(false)
          }}
        >
          Again
        </button>
      )}
    </div>
  )
}
