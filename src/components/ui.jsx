// Small shared building blocks.
import { ICONS } from '../game/icons.js'
import { POWERUPS } from '../game/powerups.js'
import { COLORS } from '../session.js'

export function Icon({ name, size = 20, stroke = 1.7, className }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  )
}

export function Wordmark({ small = false }) {
  return (
    <div className={small ? 'wordmark small' : 'wordmark'} aria-label="Tahi">
      Tahi<span className="wordmark-dot">.</span>
    </div>
  )
}

export function Orb({ color, size = 28 }) {
  return <span className="orb" style={{ '--c': color, width: size, height: size }} aria-hidden="true" />
}

/** A row of mutually exclusive choices. options: [{ value, label, sub? }] */
export function Options({ value, options, onChange, disabled = false, label }) {
  return (
    <div className="options" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={disabled && value !== o.value}
          onClick={() => !disabled && onChange(o.value)}
        >
          <span className="options-label">{o.label}</span>
          {o.sub && <span className="options-sub">{o.sub}</span>}
        </button>
      ))}
    </div>
  )
}

export function RadioList({ value, options, onChange, disabled = false, label }) {
  return (
    <div className="radio-list" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          className="radio-row"
          aria-checked={value === o.value}
          disabled={disabled && value !== o.value}
          onClick={() => !disabled && onChange(o.value)}
        >
          <span className="radio-mark" />
          <span>
            <strong>{o.label}</strong>
            <small>{o.sub}</small>
          </span>
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label, hint, disabled = false }) {
  return (
    <label className={disabled ? 'toggle disabled' : 'toggle'}>
      <span className="toggle-text">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </span>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="switch" aria-hidden="true" />
    </label>
  )
}

const COLOR_NAMES = {
  '#ec4b3c': 'Lipstick',
  '#efe3cf': 'Cream',
  '#d9a441': 'Gold',
  '#f29f95': 'Blush',
  '#4fb3a9': 'Teal',
  '#9a86f0': 'Lilac',
  '#5f8fe8': 'Blue',
}

export function Swatches({ value, taken, onChange, label }) {
  return (
    <div className="swatches" role="radiogroup" aria-label={label}>
      {COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={COLOR_NAMES[c] ?? c}
          disabled={taken === c}
          className="swatch"
          style={{ '--c': c }}
          onClick={() => onChange(c)}
        />
      ))}
    </div>
  )
}

export function Marks({ total, filled, color }) {
  return (
    <span className="marks" style={{ '--c': color }} aria-label={`${filled} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < filled ? 'on' : ''} />
      ))}
    </span>
  )
}

export function Waiting({ children }) {
  return (
    <p className="waiting">
      {children}
      <span className="waiting-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </p>
  )
}

export function HowToPlay({ solo }) {
  return (
    <details className="how">
      <summary>How to play</summary>
      <ol>
        {solo ? (
          <li>Each of you plays on your own phone. Drag anywhere to move.</li>
        ) : (
          <li>Lay the phone flat between you, one of you at each end. Drag on your half to move.</li>
        )}
        <li>Tap the arrow button (or a second finger) to dash.</li>
        <li>Push your partner out of the ring. If you play too shy, the ring shrinks.</li>
      </ol>
      <ul className="powerups">
        {Object.entries(POWERUPS).map(([k, p]) => (
          <li key={k}>
            <span className="powerup-icon" style={{ color: p.color }}>
              <Icon name={k} size={22} />
            </span>
            <span>
              <strong>{p.name}</strong> {p.desc}
            </span>
          </li>
        ))}
      </ul>
      <p className="fine">On a keyboard: WASD or arrows to move, Space or Enter to dash.</p>
    </details>
  )
}
