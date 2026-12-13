import { useEffect, useState } from 'react'
import AgeGate from './components/AgeGate.jsx'
import Home from './components/Home.jsx'
import Online from './components/Online.jsx'
import Session from './components/Session.jsx'
import { usePersistent } from './hooks.js'
import { useLocalGame } from './useGame.js'
import { COLORS, cleanName } from './session.js'
import { Room, savedRoom } from './net/room.js'
import { setSoundEnabled, unlockAudio } from './game/audio.js'

// Reconnect to a room this tab was already in (e.g. after a reload). Done once, at load.
const saved = savedRoom()
const bootRoom = saved ? Room.resume(saved) : null
const inviteCode = (new URLSearchParams(window.location.search).get('join') || '')
  .toUpperCase()
  .replace(/[^A-Z0-9]/g, '')
  .slice(0, 4)

function clearInvite() {
  if (!window.location.search) return
  const u = new URL(window.location.href)
  u.search = ''
  window.history.replaceState(null, '', u.href)
}

export default function App() {
  const [adult, setAdult] = usePersistent('tahi.adult', false)
  const [profile, setProfile] = usePersistent('tahi.profile', { name: '', color: COLORS[0] })
  const [prefs, setPrefs] = usePersistent('tahi.prefs', { sound: true, vibration: true })
  const [route, setRoute] = useState(() => (bootRoom ? { page: 'online', room: bootRoom } : { page: 'home' }))
  const [notice, setNotice] = useState(null)

  useEffect(() => setSoundEnabled(prefs.sound), [prefs.sound])
  useEffect(() => {
    // Mobile browsers only allow sound after a tap; any tap will do.
    window.addEventListener('pointerdown', unlockAudio)
    return () => window.removeEventListener('pointerdown', unlockAudio)
  }, [])

  const goHome = (message = null) => {
    setNotice(message)
    setRoute({ page: 'home' })
  }
  const named = { ...profile, name: cleanName(profile.name, '') }

  if (!adult) return <AgeGate onAccept={() => setAdult(true)} />

  if (route.page === 'online') {
    return (
      <Online
        room={route.room}
        profile={named}
        setProfile={setProfile}
        prefs={prefs}
        setPrefs={setPrefs}
        onExit={goHome}
      />
    )
  }
  if (route.page === 'local') {
    return <LocalGame profile={named} prefs={prefs} setPrefs={setPrefs} onExit={() => goHome()} />
  }
  return (
    <Home
      profile={profile}
      setProfile={setProfile}
      inviteCode={inviteCode}
      notice={notice}
      onCreate={() => {
        clearInvite()
        setNotice(null)
        setRoute({ page: 'online', room: Room.create() })
      }}
      onJoin={(code) => {
        clearInvite()
        setNotice(null)
        setRoute({ page: 'online', room: Room.join(code) })
      }}
      onLocal={() => {
        setNotice(null)
        setRoute({ page: 'local' })
      }}
    />
  )
}

function LocalGame({ profile, prefs, setPrefs, onExit }) {
  const game = useLocalGame(profile)
  return <Session game={game} room={null} prefs={prefs} setPrefs={setPrefs} onLeave={onExit} />
}
