import { useState } from 'react'
import { HowToPlay, Icon, Options, Orb, RadioList, Swatches, Toggle, Waiting, Wordmark } from './ui.jsx'
import { HEAT_LEVELS } from '../content/spice.js'
import { displayName } from '../session.js'
import { enterFullscreen } from '../hooks.js'
import { unlockAudio } from '../game/audio.js'

const RULES = [
  { value: 'winnerObeys', label: 'The winner obeys', sub: 'The loser names a dare. The winner has to do it.' },
  { value: 'loserObeys', label: 'The loser obeys', sub: 'The winner names a dare. The loser has to do it.' },
]

export default function Lobby({ state, act, me, isHost, room, peer, prefs, setPrefs, onLeave, onProfile }) {
  const online = state.mode === 'online'
  const { game, players } = state
  const names = [displayName(players, 0), displayName(players, 1)]
  const canStart = isHost && (!online || peer)
  const mine = (i) => !online || me === i
  const setGame = (patch) => act({ type: 'setGame', patch })

  const setPlayer = (i, patch) => {
    act({ type: 'setPlayer', i, ...patch })
    if (online && i === me) onProfile?.(patch)
  }

  const start = () => {
    unlockAudio()
    if (!online) enterFullscreen()
    act({ type: 'start' })
  }

  return (
    <main className="page page-lobby">
      <nav className="topbar">
        <button className="btn btn-text back" onClick={onLeave}>
          <Icon name="back" size={18} />
          {online ? 'Leave room' : 'Back'}
        </button>
        <Wordmark small />
      </nav>

      {online ? <RoomCode room={room} isHost={isHost} peer={peer} /> : <h1 className="title">Set the table</h1>}

      <section className="block">
        <h2 className="block-title">Players</h2>
        {[0, 1].map((i) => {
          const missing = online && i !== me && !peer
          const status = online
            ? i === me
              ? 'you'
              : peer
                ? 'here'
                : i === 1
                  ? 'not here yet'
                  : 'away'
            : i === 0
              ? 'bottom end'
              : 'top end'
          return (
            <div className={missing ? 'player-row missing' : 'player-row'} key={i}>
              <Orb color={players[i].color} size={30} />
              <div className="player-main">
                {mine(i) ? (
                  <input
                    className="name-inline"
                    defaultValue={players[i].name}
                    placeholder={`Player ${i + 1}`}
                    maxLength={14}
                    aria-label={`Name for player ${i + 1}`}
                    autoComplete="off"
                    enterKeyHint="done"
                    onChange={(e) => setPlayer(i, { name: e.target.value })}
                  />
                ) : (
                  <span className="player-name">{missing && !players[i].name ? 'Your partner' : names[i]}</span>
                )}
                {mine(i) && (
                  <Swatches
                    label={`Colour for ${names[i]}`}
                    value={players[i].color}
                    taken={players[1 - i].color}
                    onChange={(color) => setPlayer(i, { color })}
                  />
                )}
              </div>
              <span className="player-meta">{status}</span>
            </div>
          )
        })}
      </section>

      <section className="block">
        <h2 className="block-title">The game</h2>
        {!isHost && <p className="block-text">{names[0]} sets the rules. You’ll see them change here.</p>}
        <div className="field">
          <span className="field-label">How hot</span>
          <Options
            label="How hot"
            value={game.heat}
            disabled={!isHost}
            onChange={(heat) => setGame({ heat })}
            options={HEAT_LEVELS.map((h) => ({ value: h.id, label: h.label, sub: h.blurb }))}
          />
        </div>
        <div className="field">
          <span className="field-label">First to</span>
          <Options
            label="First to"
            value={game.winsNeeded}
            disabled={!isHost}
            onChange={(winsNeeded) => setGame({ winsNeeded })}
            options={[2, 3, 4].map((n) => ({ value: n, label: `${n} wins` }))}
          />
        </div>
        <div className="field">
          <span className="field-label">When it’s over</span>
          <RadioList
            label="When it’s over"
            value={game.rule}
            disabled={!isHost}
            onChange={(rule) => setGame({ rule })}
            options={RULES}
          />
        </div>
        <Toggle
          label="Heat cards between rounds"
          hint="A small forfeit after each round. They get hotter as you go."
          checked={game.heatCards}
          disabled={!isHost}
          onChange={(heatCards) => setGame({ heatCards })}
        />
      </section>

      <section className="block">
        <h2 className="block-title">This phone</h2>
        <Toggle label="Sound" checked={prefs.sound} onChange={(sound) => setPrefs((p) => ({ ...p, sound }))} />
        <Toggle
          label="Vibration"
          checked={prefs.vibration}
          onChange={(vibration) => setPrefs((p) => ({ ...p, vibration }))}
        />
      </section>

      <HowToPlay solo={online} />

      <div className="cta">
        {isHost ? (
          <button className="btn btn-primary" disabled={!canStart} onClick={start}>
            {canStart ? 'Start the game' : 'Waiting for your partner to join'}
          </button>
        ) : (
          <Waiting>Waiting for {names[0]} to start</Waiting>
        )}
      </div>
    </main>
  )
}

function RoomCode({ room, isHost, peer }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(room.inviteUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this link:', room.inviteUrl)
    }
  }
  const share = async () => {
    if (!navigator.share) return copy()
    try {
      await navigator.share({ title: 'Tahi', text: `Play Tahi with me. Room code ${room.code}`, url: room.inviteUrl })
    } catch {
      /* cancelled */
    }
  }

  return (
    <section className="room">
      <span className="field-label">Room code</span>
      <div className="room-code" aria-label={`Room code ${room.code.split('').join(' ')}`}>
        {room.code.split('').map((ch, i) => (
          <span key={i}>{ch}</span>
        ))}
      </div>
      {isHost && !peer && (
        <>
          <p className="block-text">
            Send the code or the link to your partner. They open Tahi on their phone and join.
          </p>
          <div className="row">
            <button className="btn btn-primary" onClick={share}>
              <Icon name="share" size={18} />
              Send invite
            </button>
            <button className="btn btn-secondary" onClick={copy}>
              <Icon name={copied ? 'check' : 'copy'} size={18} />
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
