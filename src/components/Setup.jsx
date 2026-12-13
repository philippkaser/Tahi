import Ambient from './Ambient.jsx'
import { Logo } from './AgeGate.jsx'
import { COLORS } from '../settings.js'
import { HEAT_LEVELS } from '../content/spice.js'
import { POWERUPS } from '../game/powerups.js'

const SEATS = ['Bottom of the phone', 'Top of the phone']

export default function Setup({ settings, onChange, onStart }) {
  const set = (patch) => onChange((s) => ({ ...s, ...patch }))
  const setAt = (key, i, value) =>
    onChange((s) => {
      const list = [...s[key]]
      list[i] = value
      return { ...s, [key]: list }
    })
  const label = (i) => settings.names[i].trim() || `Player ${i + 1}`

  return (
    <main className="screen-menu">
      <Ambient />
      <div className="menu-column">
        <Logo />

        <section className="card">
          <h3>Who’s playing?</h3>
          {[0, 1].map((i) => (
            <div className="player-row" key={i}>
              <div className="player-head">
                <span className="orb" style={{ '--c': settings.colors[i] }} />
                <input
                  className="name-input"
                  value={settings.names[i]}
                  maxLength={14}
                  placeholder={`Player ${i + 1}`}
                  onChange={(e) => setAt('names', i, e.target.value)}
                  autoComplete="off"
                  enterKeyHint="done"
                />
                <span className="seat">{SEATS[i]}</span>
              </div>
              <div className="swatches" role="radiogroup" aria-label={`Colour for ${label(i)}`}>
                {COLORS.map((c) => {
                  const taken = settings.colors[1 - i] === c
                  return (
                    <button
                      key={c}
                      role="radio"
                      aria-checked={settings.colors[i] === c}
                      aria-label={c}
                      disabled={taken}
                      className={settings.colors[i] === c ? 'swatch on' : 'swatch'}
                      style={{ '--c': c }}
                      onClick={() => setAt('colors', i, c)}
                    />
                  )
                })}
              </div>
            </div>
          ))}
        </section>

        <section className="card">
          <h3>How hot?</h3>
          <div className="heat-options" role="radiogroup" aria-label="Heat level">
            {HEAT_LEVELS.map((h) => (
              <button
                key={h.id}
                role="radio"
                aria-checked={settings.heat === h.id}
                className={settings.heat === h.id ? 'heat-option on' : 'heat-option'}
                onClick={() => set({ heat: h.id })}
              >
                <span className="heat-icon">{h.icon}</span>
                <strong>{h.label}</strong>
                <small>{h.blurb}</small>
              </button>
            ))}
          </div>
        </section>

        <section className="card">
          <h3>The stakes</h3>
          <div className="field">
            <span className="field-label">First to</span>
            <div className="segmented">
              {[2, 3, 4].map((n) => (
                <button
                  key={n}
                  className={settings.winsNeeded === n ? 'on' : ''}
                  onClick={() => set({ winsNeeded: n })}
                >
                  {n} wins
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label">When it’s over…</span>
            <div className="choice-list">
              <button
                className={settings.rule === 'winnerObeys' ? 'choice on' : 'choice'}
                onClick={() => set({ rule: 'winnerObeys' })}
              >
                <strong>👑 The winner obeys</strong>
                <small>The loser names a dare. The winner has to do it.</small>
              </button>
              <button
                className={settings.rule === 'loserObeys' ? 'choice on' : 'choice'}
                onClick={() => set({ rule: 'loserObeys' })}
              >
                <strong>⛓️ The loser obeys</strong>
                <small>The winner names a dare. The loser has to do it.</small>
              </button>
            </div>
          </div>

          <Toggle
            checked={settings.heatCards}
            onChange={(v) => set({ heatCards: v })}
            title="Heat cards between rounds"
            hint="A little forfeit after every round that gets hotter as the match goes on."
          />
        </section>

        <section className="card">
          <Toggle checked={settings.sound} onChange={(v) => set({ sound: v })} title="Sound" />
          <Toggle checked={settings.vibration} onChange={(v) => set({ vibration: v })} title="Vibration" />
        </section>

        <details className="card how">
          <summary>How to play</summary>
          <ol>
            <li>Lay the phone flat between you — one of you at each end.</li>
            <li>Drag anywhere on your half to move. Tap ⚡ (or a second finger) to dash.</li>
            <li>Knock your partner out of the ring. The ring shrinks if you play too shy.</li>
            <li>Grab power-ups:</li>
          </ol>
          <ul className="powerup-list">
            {Object.entries(POWERUPS).map(([k, p]) => (
              <li key={k}>
                <span className="pu-icon">{p.icon}</span>
                <span>
                  <strong>{p.name}</strong> — {p.desc}
                </span>
              </li>
            ))}
          </ul>
          <p className="muted small">On a computer: Player 1 uses WASD + Space, Player 2 uses the arrows + Enter.</p>
        </details>

        <button className="btn primary big sticky-cta" onClick={onStart}>
          Start the game 💋
        </button>
        <p className="fine-print">Talk about limits first. Anyone can pass on any dare — no questions asked.</p>
      </div>
    </main>
  )
}

function Toggle({ checked, onChange, title, hint }) {
  return (
    <label className="toggle">
      <span>
        <strong>{title}</strong>
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" aria-hidden="true" />
    </label>
  )
}
