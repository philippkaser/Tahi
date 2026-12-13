// Tiny Web Audio synth: no audio files. A slow, sultry drone, a heartbeat and juicy hits.
let ctx = null
let master = null
let noiseBuf = null
let pad = null
let enabled = true

export function setSoundEnabled(on) {
  enabled = on
  if (master) master.gain.setTargetAtTime(on ? 0.7 : 0, ctx.currentTime, 0.05)
}

/** Call from a user gesture (tap/click) so mobile browsers allow sound. */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = enabled ? 0.7 : 0
      master.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') ctx.resume()
  } catch {
    ctx = null
  }
}

const live = () => ctx && enabled && ctx.state === 'running'

function tone({ type = 'sine', f0, f1 = f0, dur = 0.2, vol = 0.3, attack = 0.005, delay = 0, lowpass }) {
  const t = ctx.currentTime + delay
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(f0, t)
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g)
  if (lowpass) {
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = lowpass
    g.connect(f)
    f.connect(master)
  } else {
    g.connect(master)
  }
  o.start(t)
  o.stop(t + dur + 0.05)
}

function noise({ dur = 0.15, vol = 0.3, freq = 1200, q = 1, delay = 0 }) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate)
    const data = noiseBuf.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const t = ctx.currentTime + delay
  const src = ctx.createBufferSource()
  src.buffer = noiseBuf
  const f = ctx.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = freq
  f.Q.value = q
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f)
  f.connect(g)
  g.connect(master)
  src.start(t)
  src.stop(t + dur + 0.05)
}

const semis = (base, n) => base * Math.pow(2, n / 12)

const sounds = {
  count: () => tone({ type: 'triangle', f0: 440, dur: 0.16, vol: 0.22 }),
  go: () => {
    tone({ type: 'triangle', f0: 660, f1: 990, dur: 0.35, vol: 0.25 })
    tone({ type: 'sine', f0: 330, f1: 495, dur: 0.45, vol: 0.2 })
  },
  bump: (p = 0.5) => {
    noise({ dur: 0.1 + p * 0.12, vol: 0.12 + p * 0.3, freq: 300 + p * 500, q: 0.8 })
    tone({ type: 'sine', f0: 170 + p * 70, f1: 55, dur: 0.2, vol: 0.2 + p * 0.4 })
  },
  dash: () => {
    noise({ dur: 0.2, vol: 0.16, freq: 2400, q: 0.7 })
    tone({ type: 'sawtooth', f0: 200, f1: 620, dur: 0.12, vol: 0.05, lowpass: 1800 })
  },
  pickup: (kind) => {
    if (kind === 'kiss') {
      tone({ type: 'sine', f0: 700, f1: 1500, dur: 0.12, vol: 0.25 })
      noise({ dur: 0.08, vol: 0.2, freq: 4200, q: 2, delay: 0.1 })
      tone({ type: 'sine', f0: 220, f1: 60, dur: 0.5, vol: 0.4, delay: 0.05 })
      return
    }
    const base = kind === 'tipsy' || kind === 'cuffs' ? 392 : 523
    const steps = kind === 'tipsy' || kind === 'cuffs' ? [0, 3, 6, 10] : [0, 4, 7, 12]
    steps.forEach((n, i) => tone({ type: 'triangle', f0: semis(base, n), dur: 0.18, vol: 0.16, delay: i * 0.05 }))
  },
  spawn: () => tone({ type: 'sine', f0: 1200, f1: 1700, dur: 0.12, vol: 0.05 }),
  denied: () => tone({ type: 'square', f0: 140, dur: 0.1, vol: 0.06, lowpass: 900 }),
  fall: () => {
    tone({ type: 'sine', f0: 520, f1: 55, dur: 0.85, vol: 0.3 })
    noise({ dur: 0.6, vol: 0.1, freq: 600, q: 0.5 })
  },
  roundOver: (draw) => {
    const chord = draw ? [0, 3, 7] : [0, 4, 7, 11]
    chord.forEach((n, i) =>
      tone({ type: 'triangle', f0: semis(349, n), dur: 1.1, vol: 0.12, attack: 0.03, delay: i * 0.07 }),
    )
  },
  heartbeat: (heat = 0.3) => {
    const v = 0.3 + heat * 0.3
    tone({ type: 'sine', f0: 62, f1: 40, dur: 0.16, vol: v, lowpass: 220 })
    tone({ type: 'sine', f0: 58, f1: 38, dur: 0.14, vol: v * 0.7, delay: 0.19, lowpass: 220 })
  },
  reveal: () => {
    ;[0, 4, 7, 11, 14].forEach((n, i) =>
      tone({ type: 'sine', f0: semis(392, n), dur: 1.4, vol: 0.09, attack: 0.04, delay: i * 0.09 }),
    )
  },
  tick: () => tone({ type: 'sine', f0: 1500, dur: 0.05, vol: 0.05 }),
}

/** sfx.bump(0.8), sfx.pickup('kiss') … silently does nothing until audio is unlocked. */
export const sfx = new Proxy(sounds, {
  get(target, key) {
    const fn = target[key]
    return (...args) => {
      if (!live() || !fn) return
      try {
        fn(...args)
      } catch {
        /* never let sound break the game */
      }
    }
  },
})

/** A low, breathy minor drone that slowly opens and closes. */
export function startPad() {
  if (!ctx || pad) return
  try {
    const out = ctx.createGain()
    out.gain.value = 0
    out.gain.setTargetAtTime(0.06, ctx.currentTime, 1.5)
    const filt = ctx.createBiquadFilter()
    filt.type = 'lowpass'
    filt.frequency.value = 420
    filt.Q.value = 3
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.08
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 220
    lfo.connect(lfoGain)
    lfoGain.connect(filt.frequency)
    const oscs = [55, 55.35, 82.41, 110.3, 130.81].map((f, i) => {
      const o = ctx.createOscillator()
      o.type = i < 2 ? 'sawtooth' : 'triangle'
      o.frequency.value = f
      o.connect(filt)
      o.start()
      return o
    })
    filt.connect(out)
    out.connect(master)
    lfo.start()
    pad = { out, oscs, lfo }
  } catch {
    pad = null
  }
}

export function stopPad() {
  if (!pad || !ctx) return
  const { out, oscs, lfo } = pad
  pad = null
  out.gain.setTargetAtTime(0, ctx.currentTime, 0.3)
  setTimeout(() => {
    try {
      oscs.forEach((o) => o.stop())
      lfo.stop()
      out.disconnect()
    } catch {
      /* already stopped */
    }
  }, 1500)
}

export function haptic(pattern) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* unsupported */
  }
}
