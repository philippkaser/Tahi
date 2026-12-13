import { useEffect, useState } from 'react'
import AgeGate from './components/AgeGate.jsx'
import Setup from './components/Setup.jsx'
import Match from './components/Match.jsx'
import Dare from './components/Dare.jsx'
import { usePersistent, enterFullscreen } from './hooks.js'
import { DEFAULT_SETTINGS, displayNames, roles } from './settings.js'
import { setSoundEnabled, unlockAudio } from './game/audio.js'

export default function App() {
  const [adult, setAdult] = usePersistent('tahi.adult', false)
  const [settings, setSettings] = usePersistent('tahi.settings', DEFAULT_SETTINGS)
  const [screen, setScreen] = useState('setup') // setup | match | dare
  const [matchId, setMatchId] = useState(0)
  const [winner, setWinner] = useState(null)

  useEffect(() => setSoundEnabled(settings.sound), [settings.sound])

  const names = displayNames(settings.names)

  const startMatch = () => {
    unlockAudio() // must happen inside the tap
    enterFullscreen()
    setMatchId((n) => n + 1)
    setScreen('match')
  }

  if (!adult) return <AgeGate onAccept={() => setAdult(true)} />

  if (screen === 'match') {
    return (
      <Match
        key={matchId}
        settings={settings}
        names={names}
        onQuit={() => setScreen('setup')}
        onFinish={(w) => {
          setWinner(w)
          setScreen('dare')
        }}
      />
    )
  }

  if (screen === 'dare' && winner !== null) {
    const { commander, performer } = roles(settings.rule, winner)
    return (
      <Dare
        settings={settings}
        names={names}
        commander={commander}
        performer={performer}
        onRematch={startMatch}
        onMenu={() => setScreen('setup')}
      />
    )
  }

  return <Setup settings={settings} onChange={setSettings} onStart={startMatch} />
}
