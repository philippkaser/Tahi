import { useEffect, useRef, useState } from 'react'
import Session from './Session.jsx'
import { Waiting, Wordmark } from './ui.jsx'
import { useGuestGame, useHostGame } from '../useGame.js'

const MESSAGES = {
  'no-room': 'There’s no open room with that code. Check it and try again.',
  'room-full': 'That room already has two people in it.',
  offline: 'Couldn’t reach the game server. Check your connection and try again.',
  'host-left': 'The room was closed.',
  busy: 'The server is busy. Try again in a minute.',
}

export default function Online({ room, profile, setProfile, prefs, setPrefs, onExit }) {
  const [joined, setJoined] = useState(room.status === 'open' && !!room.role)
  const exit = useRef(onExit)
  exit.current = onExit

  useEffect(() => {
    const fail = (reason) => exit.current(MESSAGES[reason] ?? 'The connection was lost.')
    if (room.finished && room.error) {
      fail(room.error)
      return
    }
    if (room.status === 'open' && room.role) setJoined(true)
    const offJoined = room.on('joined', () => setJoined(true))
    const offError = room.on('error', fail)
    return () => {
      offJoined()
      offError()
    }
  }, [room])

  const leave = () => {
    room.leave()
    exit.current(null)
  }
  const onProfile = (patch) => setProfile((p) => ({ ...p, ...patch }))

  if (!joined) {
    return (
      <main className="page page-center">
        <Wordmark small />
        <Waiting>{room.token ? 'Reconnecting' : 'Connecting'}</Waiting>
        <button className="btn btn-text" onClick={leave}>
          Cancel
        </button>
      </main>
    )
  }
  const Game = room.role === 'host' ? HostGame : GuestGame
  return (
    <Game room={room} profile={profile} prefs={prefs} setPrefs={setPrefs} onLeave={leave} onProfile={onProfile} />
  )
}

function HostGame({ room, profile, ...rest }) {
  const game = useHostGame(room, profile)
  return <Session game={game} room={room} {...rest} />
}

function GuestGame({ room, profile, ...rest }) {
  const game = useGuestGame(room, profile)
  return <Session game={game} room={room} {...rest} />
}
