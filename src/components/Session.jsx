import { useEffect, useState } from 'react'
import Lobby from './Lobby.jsx'
import Match from './Match.jsx'
import Dare from './Dare.jsx'
import { Waiting, Wordmark } from './ui.jsx'
import { usePeer } from '../useGame.js'

function useRoomStatus(room) {
  const [status, setStatus] = useState(room?.status ?? 'open')
  useEffect(() => {
    if (!room) return
    setStatus(room.status)
    return room.on('status', setStatus)
  }, [room])
  return status
}

/** Shows whichever screen the shared session is on. */
export default function Session({ game, room, prefs, setPrefs, onLeave, onProfile }) {
  const { state, act, me, isHost } = game
  const peer = usePeer(room)
  const status = useRoomStatus(room)

  // If the guest drops out mid-round, the host pauses until they're back.
  const live = state?.screen === 'match' && !state.result && !state.paused
  useEffect(() => {
    if (room && isHost && !peer && live) act({ type: 'pause', on: true })
  }, [room, isHost, peer, live, act])

  if (!state) {
    return (
      <main className="page page-center">
        <Wordmark small />
        <Waiting>Joining the room</Waiting>
        <button className="btn btn-text" onClick={onLeave}>
          Cancel
        </button>
      </main>
    )
  }

  const props = { state, act, me, isHost, room, peer, prefs, setPrefs, onLeave, onProfile }
  return (
    <>
      {room && status === 'reconnecting' && (
        <div className="conn-banner" role="status">
          Connection lost. Reconnecting…
        </div>
      )}
      {state.screen === 'lobby' && <Lobby {...props} />}
      {state.screen === 'match' && <Match {...props} />}
      {state.screen === 'dare' && <Dare {...props} />}
    </>
  )
}
