import { useEffect } from 'react'
import Arena from './Arena.jsx'
import { Icon, Marks, Waiting } from './ui.jsx'
import { useLayout, useWakeLock } from '../hooks.js'
import { displayName } from '../session.js'
import { startPad, stopPad } from '../game/audio.js'

export default function Match({ state, act, me, isHost, room, peer, prefs }) {
  const layout = useLayout()
  const online = state.mode === 'online'
  const names = [displayName(state.players, 0), displayName(state.players, 1)]
  const colors = state.players.map((p) => p.color)
  const mirrored = !online && layout === 'portrait'
  const { result } = state

  useWakeLock()
  useEffect(() => {
    startPad()
    return () => stopPad()
  }, [])
  useEffect(() => {
    const onHide = () => document.hidden && !online && act({ type: 'pause', on: true })
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [act, online])

  // In text, online players see "you"; on one phone everyone has a name.
  const who = (i) => (online && i === me ? 'You' : names[i])

  return (
    <div className="screen-game">
      <Arena
        key={state.round}
        mode={!online ? 'local' : isHost ? 'host' : 'guest'}
        me={me ?? 0}
        room={room}
        round={state.round}
        heat={state.heat}
        colors={colors}
        names={names}
        word={state.word}
        showHints={state.round === state.firstRound}
        paused={state.paused || (online && !peer)}
        prefs={prefs}
        onRoundEnd={(winner) => act({ type: 'roundEnd', round: state.round, winner })}
      />

      {!result && (
        <Hud
          layout={online ? 'solo' : layout}
          labels={[who(0), who(1)]}
          colors={colors}
          scores={state.scores}
          winsNeeded={state.game.winsNeeded}
          me={me}
          onPause={() => act({ type: 'pause', on: true })}
        />
      )}

      {online && !peer && (
        <div className="conn-banner" role="status">
          {names[1 - me]}’s connection dropped. Waiting for them…
        </div>
      )}

      {result && (
        <Overlay mirrored={mirrored}>
          <RoundResult state={state} act={act} me={me} online={online} names={names} who={who} colors={colors} />
        </Overlay>
      )}

      {state.paused && !result && (
        <Overlay mirrored={mirrored}>
          <div className="sheet">
            <p className="sheet-kicker">Paused</p>
            <h2 className="sheet-title">Catch your breath.</h2>
            <button className="btn btn-primary" onClick={() => act({ type: 'pause', on: false })}>
              Resume
            </button>
            <button className="btn btn-text" onClick={() => act({ type: 'lobby' })}>
              End the match
            </button>
          </div>
        </Overlay>
      )}
    </div>
  )
}

/** On one phone in portrait, show the content twice — once facing each end. */
function Overlay({ mirrored, children }) {
  if (!mirrored) {
    return (
      <div className="overlay">
        <div className="overlay-single">{children}</div>
      </div>
    )
  }
  return (
    <div className="overlay">
      <div className="overlay-half overlay-top">{children}</div>
      <div className="overlay-divider" />
      <div className="overlay-half overlay-bottom">{children}</div>
    </div>
  )
}

function Hud({ layout, labels, colors, scores, winsNeeded, me, onPause }) {
  const plate = (first, key, className) => (
    <div key={key} className={`hud ${className}`}>
      <button className="hud-pause" onClick={onPause} aria-label="Pause">
        <Icon name="pause" size={16} stroke={2} />
      </button>
      <div className="hud-scores">
        {[first, 1 - first].map((i) => (
          <span key={i} className="hud-row">
            <span className="hud-name" style={{ color: colors[i] }}>
              {labels[i]}
            </span>
            <Marks total={winsNeeded} filled={scores[i]} color={colors[i]} />
          </span>
        ))}
      </div>
    </div>
  )
  if (layout === 'solo') return plate(me, 'solo', 'hud-bottom')
  if (layout === 'landscape') return plate(0, 'wide', 'hud-wide')
  return (
    <>
      {plate(0, 'bottom', 'hud-bottom')}
      {plate(1, 'top', 'hud-top')}
    </>
  )
}

function RoundResult({ state, act, me, online, names, who, colors }) {
  const r = state.result
  const next = () => act({ type: 'next', round: state.round })

  if (r.draw) {
    return (
      <div className="sheet">
        <p className="sheet-kicker">Double knockout</p>
        <h2 className="sheet-title">A draw.</h2>
        <p className="sheet-line">{r.line}</p>
        <button className="btn btn-primary" onClick={next}>
          Replay the round
        </button>
      </div>
    )
  }

  const won = online && r.winner === me
  const title = r.matchOver
    ? won
      ? 'You win the match.'
      : `${names[r.winner]} wins the match.`
    : won
      ? 'You take it.'
      : `${names[r.winner]} takes it.`
  const iCommand = online && r.commander === me

  return (
    <div className={r.matchOver ? 'sheet sheet-final' : 'sheet'}>
      <p className="sheet-kicker">{r.matchOver ? 'Match over' : `Round ${r.roundNo}`}</p>
      <h2 className="sheet-title" style={{ '--accent': colors[r.winner] }}>
        {title}
      </h2>
      <div className="sheet-scores">
        {[0, 1].map((i) => (
          <span key={i}>
            <span style={{ color: colors[i] }}>{who(i)}</span>
            <Marks total={state.game.winsNeeded} filled={state.scores[i]} color={colors[i]} />
          </span>
        ))}
      </div>
      <p className="sheet-line">{r.line}</p>

      {r.card && (
        <div className="paper paper-card">
          <span className="paper-label">
            {online && r.performer === me ? 'Your heat card' : `Heat card for ${names[r.performer]}`}
          </span>
          <p className="paper-text">{r.card}</p>
        </div>
      )}

      {r.matchOver ? (
        <>
          <p className="sheet-line plain">
            {online
              ? iCommand
                ? `You give the orders now. ${names[r.performer]} has to obey.`
                : `${names[r.commander]} gives the orders now. You have to obey.`
              : `${names[r.commander]} gives the orders now. ${names[r.performer]} has to obey.`}
          </p>
          {!online || iCommand ? (
            <button className="btn btn-primary" onClick={() => act({ type: 'toDare' })}>
              {online ? 'Write the dare' : `${names[r.commander]}, write the dare`}
            </button>
          ) : (
            <Waiting>Waiting for {names[r.commander]}</Waiting>
          )}
        </>
      ) : (
        <button className="btn btn-primary" onClick={next}>
          {r.card ? 'Done. Next round' : 'Next round'}
        </button>
      )}
    </div>
  )
}
