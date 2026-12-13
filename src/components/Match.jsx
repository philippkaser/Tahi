import { useEffect, useMemo, useRef, useState } from 'react'
import Arena from './Arena.jsx'
import { useLayout, useWakeLock } from '../hooks.js'
import { roles } from '../settings.js'
import { startPad, stopPad, haptic } from '../game/audio.js'
import { pickHeatCard, goWord, roundLine, drawLine } from '../content/spice.js'

const BASE_HEAT = { flirty: 0.12, spicy: 0.3, wild: 0.5 }

export default function Match({ settings, names, onQuit, onFinish }) {
  const layout = useLayout()
  const [scores, setScores] = useState([0, 0])
  const [round, setRound] = useState(1) // bumps for every new Arena, replays included
  const [result, setResult] = useState(null)
  const [paused, setPaused] = useState(false)
  const usedCards = useRef(new Set())
  const { colors, winsNeeded, rule } = settings

  // The whole room warms up as the match goes on.
  const played = scores[0] + scores[1]
  const base = BASE_HEAT[settings.heat] ?? 0.3
  const heat = base + (1 - base) * Math.min(1, played / (winsNeeded * 2 - 1))
  const word = useMemo(() => goWord(settings.heat), [settings.heat, round])

  useWakeLock()
  useEffect(() => {
    startPad()
    return () => stopPad()
  }, [])
  useEffect(() => {
    const onHide = () => document.hidden && setPaused(true)
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  const handleRoundEnd = (winner) => {
    if (winner === 'draw') {
      setResult({ draw: true, line: drawLine() })
      return
    }
    const loser = 1 - winner
    const next = scores.map((v, i) => (i === winner ? v + 1 : v))
    const matchOver = next[winner] >= winsNeeded
    const { commander, performer } = roles(rule, winner)
    const card =
      settings.heatCards && !matchOver
        ? pickHeatCard(settings.heat, next[0] + next[1], names[1 - performer], usedCards.current)
        : null
    setScores(next)
    setResult({
      winner,
      loser,
      matchOver,
      commander,
      performer,
      card,
      roundNo: next[0] + next[1],
      line: roundLine(names[winner], names[loser]),
    })
    if (matchOver && settings.vibration) haptic([80, 60, 80, 60, 220])
  }

  const nextRound = () => {
    setResult(null)
    setRound((r) => r + 1)
  }

  return (
    <div className="screen-game">
      <Arena
        key={round}
        heat={heat}
        colors={colors}
        names={names}
        goWord={word}
        showHints={round === 1}
        paused={paused}
        vibration={settings.vibration}
        onRoundEnd={handleRoundEnd}
      />

      {!result && (
        <Hud
          layout={layout}
          names={names}
          colors={colors}
          scores={scores}
          winsNeeded={winsNeeded}
          onPause={() => setPaused(true)}
        />
      )}

      {result && (
        <Mirrored layout={layout}>
          {() => (
            <RoundResult
              result={result}
              names={names}
              colors={colors}
              scores={scores}
              winsNeeded={winsNeeded}
              onNext={nextRound}
              onDare={() => onFinish(result.winner)}
            />
          )}
        </Mirrored>
      )}

      {paused && !result && (
        <Mirrored layout={layout}>
          {() => (
            <div className="result-card">
              <p className="eyebrow">Paused</p>
              <h2>Catch your breath…</h2>
              <p className="tease-line">…or don’t.</p>
              <button className="btn primary" onClick={() => setPaused(false)}>
                Resume
              </button>
              <button className="btn ghost" onClick={onQuit}>
                Quit to menu
              </button>
            </div>
          )}
        </Mirrored>
      )}
    </div>
  )
}

/**
 * Full-screen overlay. In portrait the content is shown twice — once facing each player —
 * so nobody has to read upside down.
 */
function Mirrored({ layout, children }) {
  if (layout !== 'portrait') {
    return (
      <div className="overlay">
        <div className="overlay-single">{children(null)}</div>
      </div>
    )
  }
  return (
    <div className="overlay">
      <div className="overlay-half overlay-top">{children(1)}</div>
      <div className="overlay-divider" />
      <div className="overlay-half overlay-bottom">{children(0)}</div>
    </div>
  )
}

function Pips({ total, filled, color }) {
  return (
    <span className="pips" style={{ '--c': color }}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < filled ? 'on' : ''} />
      ))}
    </span>
  )
}

function Hud({ layout, names, colors, scores, winsNeeded, onPause }) {
  const bar = (first, key, className) => (
    <div key={key} className={`hud ${className}`}>
      <button className="hud-pause" onClick={onPause} aria-label="Pause">
        <span />
        <span />
      </button>
      <div className="hud-scores">
        {[first, 1 - first].map((i) => (
          <span key={i} className="hud-player">
            <span className="hud-name" style={{ color: colors[i] }}>
              {names[i]}
            </span>
            <Pips total={winsNeeded} filled={scores[i]} color={colors[i]} />
          </span>
        ))}
      </div>
    </div>
  )
  if (layout !== 'portrait') return bar(0, 'single', 'hud-landscape')
  return (
    <>
      {bar(0, 'bottom', 'hud-bottom')}
      {bar(1, 'top', 'hud-top')}
    </>
  )
}

function RoundResult({ result, names, colors, scores, winsNeeded, onNext, onDare }) {
  if (result.draw) {
    return (
      <div className="result-card">
        <p className="eyebrow">Double knockout</p>
        <h2>💥 Draw!</h2>
        <p className="tease-line">{result.line}</p>
        <button className="btn primary" onClick={onNext}>
          Replay the round
        </button>
      </div>
    )
  }

  const { winner, matchOver, commander, performer, card, line, roundNo } = result
  return (
    <div className={matchOver ? 'result-card final' : 'result-card'}>
      <p className="eyebrow">{matchOver ? 'Match over' : `Round ${roundNo}`}</p>
      <h2 style={{ color: colors[winner] }}>
        {matchOver ? `${names[winner]} wins! 👑` : `${names[winner]} takes it`}
      </h2>
      <div className="result-scores">
        {[0, 1].map((i) => (
          <span key={i} className="hud-player">
            <span className="hud-name" style={{ color: colors[i] }}>
              {names[i]}
            </span>
            <Pips total={winsNeeded} filled={scores[i]} color={colors[i]} />
          </span>
        ))}
      </div>
      <p className="tease-line">{line}</p>

      {card && (
        <div className="heat-card">
          <span className="heat-card-label">🔥 Heat card for {names[performer]}</span>
          <p>{card}</p>
        </div>
      )}

      {matchOver ? (
        <>
          <p className="obey">
            Now <b style={{ color: colors[commander] }}>{names[commander]}</b> gives the orders — and{' '}
            <b style={{ color: colors[performer] }}>{names[performer]}</b> has to obey.
          </p>
          <button className="btn primary" onClick={onDare}>
            {names[commander]}, write the dare →
          </button>
        </>
      ) : (
        <button className="btn primary" onClick={onNext}>
          {card ? 'Done 😏 Next round' : 'Next round'}
        </button>
      )}
    </div>
  )
}
