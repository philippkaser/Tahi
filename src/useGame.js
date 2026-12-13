import { useCallback, useEffect, useRef, useState } from 'react'
import { apply, createSession, COLORS, DEFAULT_GAME } from './session.js'

const GAME_PREFS = 'tahi.game'
const HOST_STATE = 'tahi.host-state'

function loadGamePrefs() {
  try {
    return { ...DEFAULT_GAME, ...JSON.parse(localStorage.getItem(GAME_PREFS) || '{}') }
  } catch {
    return DEFAULT_GAME
  }
}

function useRememberGame(game) {
  useEffect(() => {
    try {
      localStorage.setItem(GAME_PREFS, JSON.stringify(game))
    } catch {
      /* ignore */
    }
  }, [game])
}

const otherColor = (c) => COLORS.find((x) => x !== c)

/** Both players on this phone. */
export function useLocalGame(profile) {
  const [state, setState] = useState(() =>
    createSession(
      'local',
      [
        { name: profile.name, color: profile.color },
        { name: '', color: otherColor(profile.color) },
      ],
      loadGamePrefs(),
    ),
  )
  const act = useCallback((a) => setState((s) => apply(s, a, null)), [])
  useRememberGame(state.game)
  return { state, act, me: null, isHost: true }
}

/** This phone made the room: it owns the session and sends every change to the guest. */
export function useHostGame(room, profile) {
  const [state, setState] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(HOST_STATE) || 'null')
      if (saved?.code === room.code && saved.state) return saved.state // picked up after a reload
    } catch {
      /* ignore */
    }
    return createSession(
      'online',
      [
        { name: profile.name, color: profile.color },
        { name: '', color: otherColor(profile.color) },
      ],
      loadGamePrefs(),
    )
  })
  const latest = useRef(state)
  latest.current = state

  const act = useCallback((a) => setState((s) => apply(s, a, 0)), [])

  useEffect(
    () =>
      room.on('msg', (d) => {
        if (d?.k === 'act') setState((s) => apply(s, d.a, 1))
        else if (d?.k === 'hello') setState((s) => apply(s, { type: 'setPlayer', i: 1, name: d.name, color: d.color }, 1))
      }),
    [room],
  )
  useEffect(() => room.on('peer', (present) => present && room.send({ k: 'state', s: latest.current })), [room])
  useEffect(() => {
    room.send({ k: 'state', s: state })
    try {
      sessionStorage.setItem(HOST_STATE, JSON.stringify({ code: room.code, state }))
    } catch {
      /* ignore */
    }
  }, [room, state])
  useRememberGame(state.game)

  return { state, act, me: 0, isHost: true }
}

/** This phone joined someone's room: it mirrors their session and sends requests back. */
export function useGuestGame(room, profile) {
  const [state, setState] = useState(null)
  const hello = useRef(profile)
  hello.current = profile

  useEffect(() => room.on('msg', (d) => d?.k === 'state' && d.s && setState(d.s)), [room])
  useEffect(() => {
    const sayHello = () => room.send({ k: 'hello', name: hello.current.name, color: hello.current.color })
    sayHello()
    const offJoin = room.on('joined', sayHello)
    const offPeer = room.on('peer', (present) => present && sayHello())
    return () => {
      offJoin()
      offPeer()
    }
  }, [room])

  const act = useCallback((a) => room.send({ k: 'act', a }), [room])
  return { state, act, me: 1, isHost: false }
}

/** Is the other phone connected right now? */
export function usePeer(room) {
  const [present, setPresent] = useState(room ? room.peer : true)
  useEffect(() => {
    if (!room) return
    setPresent(room.peer)
    return room.on('peer', (p) => setPresent(p))
  }, [room])
  return present
}
